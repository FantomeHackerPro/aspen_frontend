import { ApiError, NetworkError } from './errors';
import { getAccessToken, notifyUnauthorized } from './token';

export interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  correlationId?: string;
  /** Réservé aux requêtes idempotentes (GET/HEAD) — jamais de retry sur les mutations. */
  retries?: number;
}

export interface HttpClient {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
}

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 2;

function buildUrl(baseUrl: string, path: string, params?: RequestOptions['params']) {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, `${baseUrl}/`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

async function parseErrorBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      return await response.json();
    } catch {
      return undefined;
    }
  }
  try {
    return await response.text();
  } catch {
    return undefined;
  }
}

function extractErrorInfo(data: unknown): { code?: string; message?: string } {
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    const code = typeof record.code === 'string' ? record.code : undefined;
    const message =
      typeof record.message === 'string'
        ? record.message
        : typeof record.error === 'string'
          ? record.error
          : typeof record.title === 'string'
            ? record.title
            : undefined;
    return { code, message };
  }
  return {};
}

export class HttpClientImpl implements HttpClient {
  constructor(private readonly baseUrl: string) {}

  get<T>(path: string, options?: RequestOptions) {
    return this.request<T>('GET', path, options);
  }

  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>('POST', path, { ...options, body });
  }

  put<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>('PUT', path, { ...options, body });
  }

  patch<T>(path: string, body?: unknown, options?: RequestOptions) {
    return this.request<T>('PATCH', path, { ...options, body });
  }

  delete<T>(path: string, options?: RequestOptions) {
    return this.request<T>('DELETE', path, options);
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const correlationId = options.correlationId ?? crypto.randomUUID();
    const retries = Math.min(options.retries ?? 0, MAX_RETRIES);
    let attempt = 0;

    for (;;) {
      try {
        return await this.send<T>(method, path, { ...options, correlationId });
      } catch (error) {
        const retryable =
          error instanceof NetworkError || (error instanceof ApiError && error.isServerError);
        if (!retryable || attempt >= retries || method !== 'GET') throw error;
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
      }
    }
  }

  private async send<T>(
    method: string,
    path: string,
    options: RequestOptions & { correlationId: string },
  ): Promise<T> {
    const { correlationId } = options;
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Correlation-ID': correlationId,
      ...options.headers,
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const token = await getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const timeoutSignal = AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeoutSignal])
      : timeoutSignal;

    let response: Response;
    try {
      response = await fetch(buildUrl(this.baseUrl, path, options.params), {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal,
        credentials: 'omit',
      });
    } catch {
      throw new NetworkError(`Erreur réseau sur ${method} ${path}`, {
        correlationId,
      });
    }

    if (response.status === 401) {
      notifyUnauthorized();
    }

    if (!response.ok) {
      const data = await parseErrorBody(response);
      const { code, message } = extractErrorInfo(data);
      throw new ApiError(
        message ?? `Erreur ${response.status} sur ${method} ${path}`,
        response.status,
        { code, data, correlationId },
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      return (await response.json()) as T;
    }
    return (await response.text()) as T;
  }
}

export const createHttpClient = (baseUrl: string): HttpClient =>
  new HttpClientImpl(baseUrl.replace(/\/+$/, ''));
