import { type HttpClient, createHttpClient } from 'services/http';

const baseUrl = import.meta.env.VITE_SECURITY_API_BASE_URL as string | undefined;

export const securityConfigured = Boolean(baseUrl);

// Contrat à confirmer avec l'OpenAPI Security Service (Q-04).
export const securityClient: HttpClient | null = baseUrl ? createHttpClient(baseUrl) : null;

export interface Permission {
  code: string;
  scope?: string;
}

// TODO(contrat) : endpoint exact à confirmer — stub en attendant l'OpenAPI.
export const getMyPermissions = () => securityClient!.get<Permission[]>('/me/permissions');
