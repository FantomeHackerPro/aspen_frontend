import { type HttpClient, createHttpClient } from 'services/http';

const baseUrl = import.meta.env.VITE_IDENTITY_API_BASE_URL as string | undefined;

export const identityConfigured = Boolean(baseUrl);

// Contrat à confirmer avec l'OpenAPI Identity Service (Q-04).
export const identityClient: HttpClient | null = baseUrl ? createHttpClient(baseUrl) : null;

// Enum aligné sur OPEN-07 du PRD Keycloak — « À VALIDER » avec le contrat Identity
// Service (Q-04). 'active' est conservé comme alias transitoire du stub local.
export type AccountLifecycleStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'disabled'
  | 'provisioning_failed'
  | 'active';

export interface AccountStatusResponse {
  status: AccountLifecycleStatus;
}

// TODO(contrat) : endpoint exact à confirmer — stub en attendant l'OpenAPI.
export const getAccountStatus = () => identityClient!.get<AccountStatusResponse>('/account/status');

export interface UserProfile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  locale?: string;
}

// TODO(contrat) : endpoint exact à confirmer — stub en attendant l'OpenAPI.
export const getMyProfile = () => identityClient!.get<UserProfile>('/me/profile');

export interface AccessRequestPayload {
  email: string;
  message?: string;
}

// TODO(contrat) : endpoint à confirmer — Identity Service ou service dédié (OQ).
export const submitAccessRequest = (payload: AccessRequestPayload) =>
  identityClient!.post<{ id: string }>('/access-requests', payload);
