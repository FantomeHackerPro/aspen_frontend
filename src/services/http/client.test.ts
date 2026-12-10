import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient } from './client';
import { ApiError, NetworkError } from './errors';
import { setAccessTokenProvider, setUnauthorizedHandler } from './token';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('HttpClient', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    setAccessTokenProvider(() => Promise.resolve('test-token'));
    setUnauthorizedHandler(vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('envoie Authorization Bearer et X-Correlation-ID', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    const client = createHttpClient('https://api.example.com');

    const result = await client.get<{ ok: boolean }>('/things');

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe('https://api.example.com/things');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-token');
    expect(headers['X-Correlation-ID']).toBeTruthy();
  });

  it('sérialise le body JSON en POST', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: '1' }, 201));
    const client = createHttpClient('https://api.example.com');

    await client.post('/things', { name: 'test' });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ name: 'test' }));
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('mappe les query params', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const client = createHttpClient('https://api.example.com');

    await client.get('/things', { params: { page: 2, q: 'asp', skip: undefined } });

    const [url] = fetchMock.mock.calls[0];
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('q')).toBe('asp');
    expect(url.searchParams.has('skip')).toBe(false);
  });

  it.each([
    [401, 'isUnauthorized'],
    [403, 'isForbidden'],
    [404, 'isNotFound'],
    [409, 'isConflict'],
    [422, 'isValidationError'],
    [500, 'isServerError'],
  ])('jette ApiError pour le statut %i', async (status, flag) => {
    fetchMock.mockResolvedValue(jsonResponse({ message: 'err' }, status));
    const client = createHttpClient('https://api.example.com');

    const error = await client.get('/things').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(status);
    expect((error as ApiError)[flag as keyof ApiError]).toBe(true);
  });

  it('notifie le handler 401', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    const client = createHttpClient('https://api.example.com');

    await client.get('/things').catch(() => undefined);

    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('jette NetworkError sur erreur réseau', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const client = createHttpClient('https://api.example.com');

    const error = await client.get('/things').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NetworkError);
  });

  it('retente un GET en cas d\u2019erreur réseau quand retries > 0', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const client = createHttpClient('https://api.example.com');

    const result = await client.get<{ ok: boolean }>('/things', { retries: 1 });

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ne retente jamais une mutation', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    const client = createHttpClient('https://api.example.com');

    await client.post('/things', {}).catch(() => undefined);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sérialise les params tableaux en clés répétées', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const client = createHttpClient('https://api.example.com');

    await client.get('/things', { params: { tag: ['a', 'b'], page: 1 } });

    const [url] = fetchMock.mock.calls[0];
    expect(url.searchParams.getAll('tag')).toEqual(['a', 'b']);
    expect(url.searchParams.get('page')).toBe('1');
  });

  it('normalise le format d\u2019erreur Identity (traceId + details)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          timestamp: '2026-01-01T00:00:00Z',
          status: 400,
          code: 'IDENTITY_INVALID',
          message: 'corps invalide',
          path: '/things',
          traceId: 'trace-1',
        },
        400,
      ),
    );
    const client = createHttpClient('https://api.example.com');

    const error = (await client.get('/things').catch((e: unknown) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.isBadRequest).toBe(true);
    expect(error.code).toBe('IDENTITY_INVALID');
    expect(error.message).toBe('corps invalide');
    expect(error.traceId).toBe('trace-1');
  });

  it('normalise le format d\u2019erreur Project Management (correlationId + details)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          code: 'PM_VALIDATION',
          message: 'champs invalides',
          correlationId: 'corr-1',
          timestamp: '2026-01-01T00:00:00Z',
          path: '/things',
          details: [{ field: 'name', issue: 'obligatoire' }],
        },
        422,
      ),
    );
    const client = createHttpClient('https://api.example.com');

    const error = (await client.get('/things').catch((e: unknown) => e)) as ApiError;

    expect(error.isValidationError).toBe(true);
    expect(error.code).toBe('PM_VALIDATION');
    expect(error.traceId).toBe('corr-1');
    expect(error.details).toEqual([{ field: 'name', issue: 'obligatoire' }]);
  });

  it('expose le corps d\u2019erreur brut et l\u2019identifiant client de corrélation', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ code: 'X', message: 'boom' }, 500));
    const client = createHttpClient('https://api.example.com');

    const error = (await client
      .get('/things', { correlationId: 'client-corr' })
      .catch((e: unknown) => e)) as ApiError;

    expect(error.isServerError).toBe(true);
    expect(error.correlationId).toBe('client-corr');
    expect(error.data).toEqual({ code: 'X', message: 'boom' });
  });
});
