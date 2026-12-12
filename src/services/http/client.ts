import { ApiError, NetworkError } from './errors';
import { getAccessToken, notifyUnauthorized } from './token';

export interface RequestOptions {
  headers?: Record<string, string>;
  params?: Record<string, ParamValue | readonly ParamValue[] | undefined>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
  correlationId?: string;
  /** Réservé aux requêtes idempotentes (GET/HEAD) — jamais de retry sur les mutations. */
  retries?: number;
}

type ParamValue = string | number | boolean;

export interface HttpClient {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
  /** Téléchargement binaire (exports PDF/CSV…) — réponse non JSON. */
  getBlob(path: string, options?: RequestOptions): Promise<Blob>;
}

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_RETRIES = 2;

function buildUrl(baseUrl: string, path: string, params?: RequestOptions['params']) {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, `${baseUrl}/`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
}

interface ErrorInfo {
  code?: string;
  message?: string;
  traceId?: string;
  details?: unknown;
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

// Mappe les deux formats d'erreur backend vers une forme unifiée :
// `traceId` (Identity) et `correlationId` (PM) désignent le même identifiant
// de corrélation backend ; on le conserve dans `ApiError.traceId` sans jamais l'afficher
// (FE-BE-007). L'identifiant émis par le client reste dans `ApiError.correlationId`.
function extractErrorInfo(data: unknown): ErrorInfo {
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
    const backendTraceId = typeof record.traceId === 'string' ? record.traceId : undefined;
    const backendCorrelationId =
      typeof record.correlationId === 'string' ? record.correlationId : undefined;
    return {
      code,
      message,
      traceId: backendTraceId ?? backendCorrelationId,
      details: record.details,
    };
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

  getBlob(path: string, options: RequestOptions = {}) {
    return this.sendBlob('GET', path, options);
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
    const response = await this.execute(method, path, options);

    if (response.status === 204) {
      return undefined as T;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      return (await response.json()) as T;
    }
    return (await response.text()) as T;
  }

  private async sendBlob(method: string, path: string, options: RequestOptions): Promise<Blob> {
    const correlationId = options.correlationId ?? crypto.randomUUID();
    const response = await this.execute(method, path, { ...options, correlationId });
    return response.blob();
  }

  /** Exécute la requête et renvoie la `Response` si le statut est OK ; jette sinon. */
  private async execute(
    method: string,
    path: string,
    options: RequestOptions & { correlationId: string },
  ): Promise<Response> {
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
      const { code, message, traceId, details } = extractErrorInfo(data);
      throw new ApiError(
        message ?? `Erreur ${response.status} sur ${method} ${path}`,
        response.status,
        {
          code,
          correlationId,
          traceId,
          details,
          data,
        },
      );
    }

    return response;
  }
}

export const createHttpClient = (baseUrl: string): HttpClient =>
  new HttpClientImpl(baseUrl.replace(/\/+$/, ''));
