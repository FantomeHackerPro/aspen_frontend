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

const identityFixture = {
  id: 'u1',
  email: 'demo@aspen.dev',
  pendingEmail: null,
  emailVerified: true,
  firstName: 'Demo',
  lastName: 'User',
  phoneNumber: null,
  status: 'ACTIVE',
  accountType: 'STANDARD',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  operationId: null,
};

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

  it('getMyIdentity appelle /api/v1/identities/me avec Bearer', async () => {
    fetchMock.mockResolvedValue(jsonResponse(identityFixture));
    const { getMyIdentity } = await import('./client');

    const result = await getMyIdentity();

    expect(result.email).toBe('demo@aspen.dev');
    expect(result.status).toBe('ACTIVE');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe('https://identity.example.com/api/v1/identities/me');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer id-token');
  });

  it('getMyIdentity rejette une réponse hors contrat', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 'u1' }));
    const { getMyIdentity } = await import('./client');

    await expect(getMyIdentity()).rejects.toThrow(/Identity invalide/);
  });

  it('propage ApiError sur erreur HTTP', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'boom' }, 500));
    const { getMyIdentity } = await import('./client');

    await expect(getMyIdentity()).rejects.toBeInstanceOf(ApiError);
  });

  it('submitAccessRequest signale le contrat non confirmé (OI-7)', async () => {
    const { submitAccessRequest } = await import('./client');

    await expect(submitAccessRequest({ email: 'demo@aspen.dev' })).rejects.toThrow(/non confirmé/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
