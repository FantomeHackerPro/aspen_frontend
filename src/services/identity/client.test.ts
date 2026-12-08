import { ApiError } from 'services/http';
import { setAccessTokenProvider } from 'services/http/token';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_IDENTITY_API_BASE_URL', 'https://identity.example.com');

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('identity client', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    setAccessTokenProvider(() => Promise.resolve('id-token'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('est configuré quand VITE_IDENTITY_API_BASE_URL est définie', async () => {
    const mod = await import('./client');
    expect(mod.identityConfigured).toBe(true);
    expect(mod.identityClient).not.toBeNull();
  });

  it('getAccountStatus appelle /account/status avec Bearer', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ status: 'approved' }));
    const { getAccountStatus } = await import('./client');

    const result = await getAccountStatus();

    expect(result.status).toBe('approved');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe('https://identity.example.com/account/status');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer id-token');
  });

  it('getMyProfile appelle /me/profile', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 'u1', email: 'demo@aspen.dev' }));
    const { getMyProfile } = await import('./client');

    const result = await getMyProfile();

    expect(result.email).toBe('demo@aspen.dev');
    const [url] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe('https://identity.example.com/me/profile');
  });

  it('propage ApiError sur erreur HTTP', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'boom' }, 500));
    const { getAccountStatus } = await import('./client');

    await expect(getAccountStatus()).rejects.toBeInstanceOf(ApiError);
  });
});
