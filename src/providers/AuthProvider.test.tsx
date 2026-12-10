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

vi.mock('auth/account', () => ({
  fetchAccountStatus: vi.fn().mockResolvedValue('ACTIVE'),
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

// Parcours unique (SSO OIDC) : un 401 du client HTTP déclenche une seule
// reconnexion Keycloak, sans boucle (FE-BE-008).
describe('AuthProvider — handler 401', () => {
  it('un 401 relance la connexion Keycloak', async () => {
    mockKc.initResult = false;
    const { result } = await setup();
    await waitFor(() => expect(result.current.status).toBe('unauthenticated'));

    const { notifyUnauthorized } = await import('services/http/token');
    act(() => {
      notifyUnauthorized();
    });

    expect(mockKc.login).toHaveBeenCalledWith({
      redirectUri: `${window.location.origin}/auth/callback`,
    });
  });
});
