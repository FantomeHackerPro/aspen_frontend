import { ApiError } from 'services/http';
import { setAccessTokenProvider } from 'services/http/token';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_SECURITY_API_BASE_URL', 'https://security.example.com');

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('security client', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    setAccessTokenProvider(() => Promise.resolve('sec-token'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('getMyPermissions appelle /me/permissions avec Bearer', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ code: 'project:read' }]));
    const { getMyPermissions, securityConfigured } = await import('./client');

    expect(securityConfigured).toBe(true);
    const result = await getMyPermissions();

    expect(result).toEqual([{ code: 'project:read' }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe('https://security.example.com/me/permissions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sec-token');
  });

  it('propage ApiError sur 403', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'forbidden' }, 403));
    const { getMyPermissions } = await import('./client');

    await expect(getMyPermissions()).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
    });
    expect(ApiError).toBeDefined();
  });
});
