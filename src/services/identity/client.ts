import { type HttpClient, createHttpClient } from 'services/http';

const baseUrl = import.meta.env.VITE_IDENTITY_API_BASE_URL as string | undefined;

export const identityConfigured = Boolean(baseUrl);

// Contrat à confirmer avec l'OpenAPI Identity Service (Q-04).
export const identityClient: HttpClient | null = baseUrl ? createHttpClient(baseUrl) : null;

export type AccountLifecycleStatus = 'pending' | 'active' | 'suspended' | 'disabled';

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
