export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly data?: unknown;
  readonly correlationId?: string;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; data?: unknown; correlationId?: string },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.data = options?.data;
    this.correlationId = options?.correlationId;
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
