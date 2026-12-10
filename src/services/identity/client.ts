import { serviceEndpoints } from 'services/env';
import { type HttpClient, createHttpClient } from 'services/http';

const baseUrl = serviceEndpoints.identity;

export const identityConfigured = Boolean(baseUrl);

// Contrat confirmé avec `UserIdentityRestController` (préfixe `/api/v1`).
export const identityClient: HttpClient | null = baseUrl ? createHttpClient(baseUrl) : null;

/** Enum aligné sur `fr.ece.identity_service.enums.AccountStatus` (contrat confirmé). */
export type AccountLifecycleStatus =
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DISABLED'
  | 'DELETED'
  | 'ANONYMIZED';

/** Enum aligné sur `fr.ece.identity_service.enums.AccountType`. */
export type AccountType = 'STANDARD' | 'ADMIN';

const ACCOUNT_STATUSES: readonly AccountLifecycleStatus[] = [
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'DISABLED',
  'DELETED',
  'ANONYMIZED',
];

/** DTO aligné sur `UserIdentityResponse` (Identity Service). */
export interface UserIdentity {
  id: string;
  email: string;
  pendingEmail?: string | null;
  emailVerified: boolean;
  firstName?: string | null;
  lastName?: string | null;
  phoneNumber?: string | null;
  status: AccountLifecycleStatus;
  accountType: AccountType;
  createdAt: string;
  updatedAt: string;
  operationId?: string | null;
}

// Validation à la frontière (SEC-30, BP-08) : rejette une réponse hors contrat
// plutôt que de propager des champs non typés vers l'UI.
function parseUserIdentity(data: unknown): UserIdentity {
  if (!data || typeof data !== 'object') {
    throw new Error('Réponse Identity invalide : corps non exploitable');
  }
  const record = data as Record<string, unknown>;
  const status = record.status;
  if (
    typeof record.id !== 'string' ||
    typeof record.email !== 'string' ||
    typeof status !== 'string' ||
    !ACCOUNT_STATUSES.includes(status as AccountLifecycleStatus)
  ) {
    throw new Error('Réponse Identity invalide : champs requis manquants');
  }
  return data as UserIdentity;
}

/** `GET /api/v1/identities/me` — profil ASPEN du titulaire actif. */
export const getMyIdentity = async (): Promise<UserIdentity> =>
  parseUserIdentity(await identityClient!.get<unknown>('/api/v1/identities/me'));

export interface AccessRequestPayload {
  email: string;
  message?: string;
}

export interface AccessRequestReceipt {
  id: string;
}

/**
 * Contrat « demande d'accès » NON confirmé (OI-2 / OI-7) : aucun contrôleur
 * « access request » n'existe dans Identity Service. Aucun endpoint n'est
 * inventé : la page `/access-request` dépend de cette interface, dont
 * l'implémentation par défaut signale l'absence de contrat (voir
 * `docs/TODO_CONTRATS.md`). Le jour où le contrat est confirmé, fournir une
 * implémentation réelle derrière la même interface.
 */
export interface AccessRequestGateway {
  submit(payload: AccessRequestPayload): Promise<AccessRequestReceipt>;
}

const unconfirmedAccessRequestGateway: AccessRequestGateway = {
  submit: () => Promise.reject(new Error('Contrat « demande d’accès » non confirmé (OI-7)')),
};

export const submitAccessRequest = (payload: AccessRequestPayload): Promise<AccessRequestReceipt> =>
  unconfirmedAccessRequestGateway.submit(payload);
