import type { PropsWithChildren } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// État mutable lu par le mock Keycloak — configurable par test.
const mockKc = {
  initResult: true as boolean | Error,
  token: 'access-token-1' as string | undefined,
  tokenParsed: {
    sub: 'user-1',
    preferred_username: 'demo',
    name: 'Démo ASPEN',
    email: 'demo@aspen.local',
    realm_access: { roles: ['user'] },
  } as Record<string, unknown> | undefined,
  expired: false,
  login: vi.fn(),
  logout: vi.fn(),
  updateToken: vi.fn().mockResolvedValue(true),
  isTokenExpired: vi.fn(),
};

vi.mock('keycloak-js', () => ({
  default: class MockKeycloak {
    constructor(public config: unknown) {
      void config;
    }
    init = vi.fn(() =>
      mockKc.initResult instanceof Error
        ? Promise.reject(mockKc.initResult)
        : Promise.resolve(mockKc.initResult),
    );
    get token() {
      return mockKc.token;
    }
    get tokenParsed() {
      return mockKc.tokenParsed;
    }
    isTokenExpired = (...args: unknown[]) => {
      mockKc.isTokenExpired(...args);
      return mockKc.expired;
    };
    updateToken = mockKc.updateToken;
    login = mockKc.login;
    logout = mockKc.logout;
  },
}));

// Grant password (connexion classique) : on mocke la couche réseau pour tester
// uniquement l'unification des sessions dans le provider.
const requestPasswordTokenMock = vi.hoisted(() => vi.fn());
const refreshPasswordTokenMock = vi.hoisted(() => vi.fn());
const revokePasswordSessionMock = vi.hoisted(() => vi.fn());

vi.mock('auth/password-grant', () => ({
  requestPasswordToken: requestPasswordTokenMock,
  refreshPasswordToken: refreshPasswordTokenMock,
  revokePasswordSession: revokePasswordSessionMock,
}));

vi.mock('auth/account', () => ({
  fetchAccountStatus: vi.fn().mockResolvedValue('active'),
}));

const setup = async (withOidcEnv = true) => {
  if (withOidcEnv) {
    vi.stubEnv('VITE_OIDC_ISSUER_URL', 'https://sso.example.com/realms/aspen');
    vi.stubEnv('VITE_OIDC_CLIENT_ID', 'aspen-frontend');
  } else {
    // .env local définit les vars OIDC : on les force vides pour simuler l'absence.
    vi.stubEnv('VITE_OIDC_ISSUER_URL', '');
    vi.stubEnv('VITE_OIDC_CLIENT_ID', '');
  }
  vi.resetModules();
  const { default: AuthProvider, useAuth } = await import('./AuthProvider');
  const Wrapper = ({ children }: PropsWithChildren) => <AuthProvider>{children}</AuthProvider>;
  return renderHook(() => useAuth(), { wrapper: Wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  requestPasswordTokenMock.mockReset();
  refreshPasswordTokenMock.mockReset();
  revokePasswordSessionMock.mockReset();
  mockKc.initResult = true;
  mockKc.token = 'access-token-1';
  mockKc.expired = false;
  mockKc.tokenParsed = {
    sub: 'user-1',
    preferred_username: 'demo',
    name: 'Démo ASPEN',
    email: 'demo@aspen.local',
    realm_access: { roles: ['user'] },
  };
});

describe('AuthProvider', () => {
  it('passe en authenticated et mappe l’utilisateur du token', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user).toEqual({
      id: 'user-1',
      username: 'demo',
      name: 'Démo ASPEN',
      email: 'demo@aspen.local',
      roles: ['user'],
    });
  });

  it('passe en unauthenticated si check-sso ne trouve pas de session', async () => {
    mockKc.initResult = false;
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
    expect(result.current.user).toBeNull();
  });

  it('passe en unauthenticated si l’init Keycloak échoue', async () => {
    mockKc.initResult = new Error('kc down');
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));
  });

  it('est unconfigured sans configuration OIDC', async () => {
    const { result } = await setup(false);
    expect(result.current.status).toBe('unconfigured');
    act(() => {
      result.current.login();
    });
    expect(mockKc.login).not.toHaveBeenCalled();
  });

  it('getAccessToken retourne le token sans refresh si non expiré', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    let token: string | null = null;
    await act(async () => {
      token = await result.current.getAccessToken();
    });
    expect(token).toBe('access-token-1');
    expect(mockKc.updateToken).not.toHaveBeenCalled();
  });

  it('getAccessToken déclenche updateToken si le token est expiré', async () => {
    mockKc.expired = true;
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    let token: string | null = null;
    await act(async () => {
      token = await result.current.getAccessToken();
    });
    expect(mockKc.updateToken).toHaveBeenCalledWith(30);
    expect(token).toBe('access-token-1');
  });

  it('getAccessToken retourne null si le refresh échoue', async () => {
    mockKc.expired = true;
    mockKc.updateToken.mockRejectedValueOnce(new Error('refresh failed'));
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    let token: string | null = 'unset';
    await act(async () => {
      token = await result.current.getAccessToken();
    });
    expect(token).toBeNull();
  });

  it('logout nettoie l’état local et appelle keycloak.logout', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    await act(async () => {
      result.current.logout();
    });
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(mockKc.logout).toHaveBeenCalledWith({
      redirectUri: `${window.location.origin}/login`,
    });
  });

  it('loginWithIdp redirige vers l’IdP brokéré indiqué', async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    act(() => {
      result.current.loginWithIdp('google');
    });
    expect(mockKc.login).toHaveBeenCalledWith({
      redirectUri: `${window.location.origin}/auth/callback`,
      idpHint: 'google',
    });
  });

  it('loginWithIdp ne fait rien sans configuration OIDC', async () => {
    const { result } = await setup(false);
    act(() => {
      result.current.loginWithIdp('google');
    });
    expect(mockKc.login).not.toHaveBeenCalled();
  });
});

// Session classique (Direct Access Grants) : vérifie l'unification avec le flux SSO.
const classicSession = (
  overrides: Partial<{
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
  }> = {},
) => ({
  accessToken: 'classic-access',
  refreshToken: 'classic-refresh',
  expiresAt: Date.now() + 300_000,
  claims: {
    sub: 'user-classic',
    preferred_username: 'demo',
    name: 'Démo ASPEN',
    email: 'demo@aspen.local',
    realm_access: { roles: ['aspen_user'] },
  },
  ...overrides,
});

describe('AuthProvider — session classique (grant password)', () => {
  const setupClassic = async () => {
    mockKc.initResult = false; // aucune session SSO préexistante
    return setup();
  };

  it('loginWithPassword authentifie et mappe l’utilisateur', async () => {
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockResolvedValueOnce(classicSession());
    await act(async () => {
      await result.current.loginWithPassword('demo@aspen.local', 'Demo1234!');
    });

    expect(requestPasswordTokenMock).toHaveBeenCalledWith('demo@aspen.local', 'Demo1234!');
    expect(result.current.status).toBe('authenticated');
    expect(result.current.user).toEqual({
      id: 'user-classic',
      username: 'demo',
      name: 'Démo ASPEN',
      email: 'demo@aspen.local',
      roles: ['aspen_user'],
    });
    expect(result.current.accountStatus).toBe('active');
  });

  it('loginWithPassword propage l’erreur sans changer le statut', async () => {
    const { AuthError } = await import('auth/types');
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockRejectedValueOnce(new AuthError('INVALID_CREDENTIALS'));

    await expect(result.current.loginWithPassword('demo', 'bad')).rejects.toBeInstanceOf(AuthError);
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
  });

  it('getAccessToken renvoie l’access token classique sans refresh si valide', async () => {
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockResolvedValueOnce(classicSession({ accessToken: 'classic-a' }));
    await act(async () => {
      await result.current.loginWithPassword('demo', 'x');
    });

    let token: string | null = null;
    await act(async () => {
      token = await result.current.getAccessToken();
    });
    expect(token).toBe('classic-a');
    expect(refreshPasswordTokenMock).not.toHaveBeenCalled();
    expect(mockKc.updateToken).not.toHaveBeenCalled();
  });

  it('getAccessToken rafraîchit la session classique proche de l’expiration', async () => {
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockResolvedValueOnce(
      classicSession({ accessToken: 'classic-old', expiresAt: Date.now() + 5_000 }),
    );
    await act(async () => {
      await result.current.loginWithPassword('demo', 'x');
    });

    refreshPasswordTokenMock.mockResolvedValueOnce(
      classicSession({ accessToken: 'classic-new', refreshToken: 'classic-refresh-2' }),
    );
    let token: string | null = null;
    await act(async () => {
      token = await result.current.getAccessToken();
    });

    expect(refreshPasswordTokenMock).toHaveBeenCalledWith('classic-refresh');
    expect(token).toBe('classic-new');
  });

  it('getAccessToken retourne null si le refresh classique échoue', async () => {
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockResolvedValueOnce(
      classicSession({ expiresAt: Date.now() + 5_000 }),
    );
    await act(async () => {
      await result.current.loginWithPassword('demo', 'x');
    });

    refreshPasswordTokenMock.mockRejectedValueOnce(new Error('refresh failed'));
    let token: string | null = 'unset';
    await act(async () => {
      token = await result.current.getAccessToken();
    });
    expect(token).toBeNull();
  });

  it('logout d’une session classique révoque côté Keycloak sans redirection SSO', async () => {
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockResolvedValueOnce(classicSession());
    await act(async () => {
      await result.current.loginWithPassword('demo', 'x');
    });

    act(() => {
      result.current.logout();
    });

    expect(revokePasswordSessionMock).toHaveBeenCalledWith('classic-refresh');
    expect(mockKc.logout).not.toHaveBeenCalled();
    expect(result.current.status).toBe('unauthenticated');
  });

  it('401 sur session classique : retour au formulaire sans redirection Keycloak', async () => {
    const { result } = await setupClassic();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    requestPasswordTokenMock.mockResolvedValueOnce(classicSession());
    await act(async () => {
      await result.current.loginWithPassword('demo', 'x');
    });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    const { notifyUnauthorized } = await import('services/http/token');
    act(() => {
      notifyUnauthorized();
    });

    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.user).toBeNull();
    expect(mockKc.login).not.toHaveBeenCalled();
  });
});
