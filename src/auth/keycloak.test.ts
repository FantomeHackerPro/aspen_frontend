import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock de keycloak-js : on capture la config passée au constructeur.
const instances: Array<{ url: string; realm: string; clientId: string }> = [];

vi.mock('keycloak-js', () => ({
  default: class MockKeycloak {
    constructor(public config: { url: string; realm: string; clientId: string }) {
      instances.push(config);
    }
    init = vi.fn().mockResolvedValue(true);
    token: string | undefined = 'test-token';
    tokenParsed = { sub: 'user-1', preferred_username: 'demo' };
    isTokenExpired = vi.fn().mockReturnValue(false);
    updateToken = vi.fn().mockResolvedValue(true);
    login = vi.fn();
    logout = vi.fn();
  },
}));

const load = async () => {
  vi.resetModules();
  return import('./keycloak');
};

const setOidcEnv = (issuer = 'https://sso.example.com/realms/aspen') => {
  vi.stubEnv('VITE_OIDC_ISSUER_URL', issuer);
  vi.stubEnv('VITE_OIDC_CLIENT_ID', 'aspen-frontend');
};

beforeEach(() => {
  instances.length = 0;
  vi.unstubAllEnvs();
});

describe('keycloak.ts — configuration OIDC', () => {
  it('extrait url et realm depuis un issuer /realms/<realm>', async () => {
    setOidcEnv('https://sso.example.com/realms/aspen');
    const mod = await load();
    expect(instances).toHaveLength(1);
    expect(instances[0]).toEqual({
      url: 'https://sso.example.com',
      realm: 'aspen',
      clientId: 'aspen-frontend',
    });
    expect(mod.oidcEnabled).toBe(true);
    expect(mod.keycloak).not.toBeNull();
  });

  it('utilise VITE_OIDC_REALM quand l’issuer ne contient pas /realms/', async () => {
    setOidcEnv('https://sso.example.com/auth');
    vi.stubEnv('VITE_OIDC_REALM', 'custom-realm');
    await load();
    expect(instances[0].url).toBe('https://sso.example.com/auth');
    expect(instances[0].realm).toBe('custom-realm');
  });

  it('défaut realm « aspen » si issuer non standard et pas d’override', async () => {
    setOidcEnv('https://sso.example.com');
    await load();
    expect(instances[0].realm).toBe('aspen');
  });

  it('tolère un issuer avec slash final', async () => {
    setOidcEnv('https://sso.example.com/realms/aspen/');
    await load();
    expect(instances[0].url).toBe('https://sso.example.com');
    expect(instances[0].realm).toBe('aspen');
  });

  it('oidcEnabled=false si issuer ou client_id manquant', async () => {
    // .env local peut définir les vars OIDC : on les force vides pour simuler l'absence.
    vi.stubEnv('VITE_OIDC_ISSUER_URL', '');
    vi.stubEnv('VITE_OIDC_CLIENT_ID', '');
    const mod = await load();
    expect(mod.oidcEnabled).toBe(false);
    expect(mod.keycloak).toBeNull();
    expect(instances).toHaveLength(0);
  });

  it('VITE_DISABLE_AUTH=true désactive OIDC même avec config complète', async () => {
    setOidcEnv();
    vi.stubEnv('VITE_DISABLE_AUTH', 'true');
    const mod = await load();
    expect(mod.oidcEnabled).toBe(false);
  });
});

describe('keycloak.ts — URI de redirection', () => {
  it('callback par défaut = <origin>/auth/callback', async () => {
    setOidcEnv();
    const mod = await load();
    expect(mod.oidcRedirectUri()).toBe(`${window.location.origin}/auth/callback`);
  });

  it('post-logout par défaut = <origin>/login', async () => {
    setOidcEnv();
    const mod = await load();
    expect(mod.oidcPostLogoutRedirectUri()).toBe(`${window.location.origin}/login`);
  });

  it('respecte VITE_OIDC_REDIRECT_URI et VITE_OIDC_POST_LOGOUT_REDIRECT_URI', async () => {
    setOidcEnv();
    vi.stubEnv('VITE_OIDC_REDIRECT_URI', 'https://app.example.com/cb');
    vi.stubEnv('VITE_OIDC_POST_LOGOUT_REDIRECT_URI', 'https://app.example.com/login');
    const mod = await load();
    expect(mod.oidcRedirectUri()).toBe('https://app.example.com/cb');
    expect(mod.oidcPostLogoutRedirectUri()).toBe('https://app.example.com/login');
  });
});
