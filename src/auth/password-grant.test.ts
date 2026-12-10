import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock de keycloak-js : password-grant importe keycloak.ts (instancie Keycloak).
vi.mock('keycloak-js', () => ({
  default: class MockKeycloak {
    constructor(public config: unknown) {}
    init = vi.fn().mockResolvedValue(true);
    token: string | undefined = 'test-token';
    tokenParsed = {};
    isTokenExpired = vi.fn().mockReturnValue(false);
    updateToken = vi.fn().mockResolvedValue(true);
    login = vi.fn();
    logout = vi.fn();
  },
}));

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const setOidcEnv = () => {
  vi.stubEnv('VITE_OIDC_ISSUER_URL', 'https://sso.example.com/realms/aspen');
  vi.stubEnv('VITE_OIDC_CLIENT_ID', 'aspen-frontend');
};

const load = async () => {
  vi.resetModules();
  return import('./password-grant');
};

const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const accessToken = (claims: object) => `header.${b64url(claims)}.signature`;

const respond = (status: number, body: unknown) => {
  fetchMock.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response);
};

const firstCall = () => fetchMock.mock.calls[0] as [string, RequestInit];
const bodyOf = (init: RequestInit) => init.body as URLSearchParams;

beforeEach(() => {
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe('password-grant — connexion classique (grant password)', () => {
  it('envoie une requête form-urlencoded et construit la session', async () => {
    setOidcEnv();
    const { requestPasswordToken } = await load();
    respond(200, {
      access_token: accessToken({
        sub: 'u1',
        preferred_username: 'demo',
        realm_access: { roles: ['aspen_user'] },
      }),
      refresh_token: 'refresh-1',
      expires_in: 300,
    });

    const session = await requestPasswordToken('demo', 'Demo1234!');

    const [url, init] = firstCall();
    expect(url).toBe('https://sso.example.com/realms/aspen/protocol/openid-connect/token');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = bodyOf(init);
    expect(body.get('grant_type')).toBe('password');
    expect(body.get('client_id')).toBe('aspen-frontend');
    expect(body.get('username')).toBe('demo');
    expect(body.get('password')).toBe('Demo1234!');
    expect(body.get('scope')).toBe('openid profile email');

    expect(session.accessToken).not.toBe('');
    expect(session.refreshToken).toBe('refresh-1');
    expect(session.claims.sub).toBe('u1');
    expect(session.claims.realm_access?.roles).toEqual(['aspen_user']);
    expect(session.expiresAt).toBeGreaterThan(Date.now());
  });

  it('401 → AuthError INVALID_CREDENTIALS', async () => {
    setOidcEnv();
    const { requestPasswordToken } = await load();
    respond(401, { error: 'invalid_grant' });
    await expect(requestPasswordToken('demo', 'bad')).rejects.toMatchObject({
      name: 'AuthError',
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('400 → AuthError ACCOUNT_NOT_READY', async () => {
    setOidcEnv();
    const { requestPasswordToken } = await load();
    respond(400, { error: 'invalid_grant' });
    await expect(requestPasswordToken('demo', 'x')).rejects.toMatchObject({
      code: 'ACCOUNT_NOT_READY',
    });
  });

  it('panne réseau → AuthError NETWORK', async () => {
    setOidcEnv();
    const { requestPasswordToken } = await load();
    fetchMock.mockRejectedValueOnce(new TypeError('network down'));
    await expect(requestPasswordToken('demo', 'x')).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('5xx → AuthError UNKNOWN', async () => {
    setOidcEnv();
    const { requestPasswordToken } = await load();
    respond(503, {});
    await expect(requestPasswordToken('demo', 'x')).rejects.toMatchObject({ code: 'UNKNOWN' });
  });

  it('réponse invalide → AuthError UNKNOWN', async () => {
    setOidcEnv();
    const { requestPasswordToken } = await load();
    respond(200, { unexpected: true });
    await expect(requestPasswordToken('demo', 'x')).rejects.toMatchObject({ code: 'UNKNOWN' });
  });

  it('refresh : grant_type=refresh_token et rotation du refresh token', async () => {
    setOidcEnv();
    const { refreshPasswordToken } = await load();
    respond(200, {
      access_token: accessToken({ sub: 'u1' }),
      refresh_token: 'refresh-2',
      expires_in: 300,
    });

    const session = await refreshPasswordToken('refresh-1');

    const [, init] = firstCall();
    expect(bodyOf(init).get('grant_type')).toBe('refresh_token');
    expect(bodyOf(init).get('refresh_token')).toBe('refresh-1');
    expect(session.refreshToken).toBe('refresh-2');
  });
});

describe('password-grant — révocation et décodage', () => {
  it('revokePasswordSession : POST /logout avec client_id + refresh_token', async () => {
    setOidcEnv();
    const { revokePasswordSession } = await load();
    respond(204, undefined);

    await revokePasswordSession('refresh-1');

    const [url, init] = firstCall();
    expect(url).toBe('https://sso.example.com/realms/aspen/protocol/openid-connect/logout');
    expect(bodyOf(init).get('client_id')).toBe('aspen-frontend');
    expect(bodyOf(init).get('refresh_token')).toBe('refresh-1');
  });

  it('revokePasswordSession : best-effort, ne propage pas les erreurs', async () => {
    setOidcEnv();
    const { revokePasswordSession } = await load();
    fetchMock.mockRejectedValueOnce(new TypeError('network down'));
    await expect(revokePasswordSession('refresh-1')).resolves.toBeUndefined();
  });

  it('decodeAccessTokenClaims : token malformé → objet vide', async () => {
    setOidcEnv();
    const { decodeAccessTokenClaims } = await load();
    expect(decodeAccessTokenClaims('not-a-jwt')).toEqual({});
    expect(decodeAccessTokenClaims('a.@@not-base64@@.c')).toEqual({});
  });
});
