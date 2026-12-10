/**
 * Forme d'erreur unifiée côté frontend, alignée sur les deux formats backend :
 * - Identity / Security : `{ timestamp, status, code, message, path, traceId }`
 * - Project Management   : `{ code, message, correlationId, timestamp, path, details[] }`
 * Le code fonctionnel backend et l'identifiant de traçage sont conservés pour le
 * diagnostic et la corrélation (FE-BE-007) ; aucun de ces éléments n'est affiché
 * tel quel à l'utilisateur (AGENTS 14, SEC-40).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  /** Identifiant de corrélation envoyé par le client (header X-Correlation-ID). */
  readonly correlationId?: string;
  /** Trace technique renvoyée par le backend (Identity/Security) ou correlationId (PM). */
  readonly traceId?: string;
  readonly details?: unknown;
  readonly data?: unknown;

  constructor(
    message: string,
    status: number,
    options?: {
      code?: string;
      correlationId?: string;
      traceId?: string;
      details?: unknown;
      data?: unknown;
    },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.correlationId = options?.correlationId;
    this.traceId = options?.traceId;
    this.details = options?.details;
    this.data = options?.data;
  }

  get isBadRequest() {
    return this.status === 400;
  }

  get isUnauthorized() {
    return this.status === 401;
  }

  get isForbidden() {
    return this.status === 403;
  }

  get isNotFound() {
    return this.status === 404;
  }

  get isConflict() {
    return this.status === 409;
  }

  get isValidationError() {
    return this.status === 422;
  }

  get isRateLimited() {
    return this.status === 429;
  }

  get isServerError() {
    return this.status >= 500;
  }
}

export class NetworkError extends Error {
  readonly correlationId?: string;

  constructor(message: string, options?: { correlationId?: string }) {
    super(message);
    this.name = 'NetworkError';
    this.correlationId = options?.correlationId;
  }
}
