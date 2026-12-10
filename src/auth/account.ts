import { getMyIdentity, identityClient } from 'services/identity/client';
import type { AccountLifecycleStatus } from 'services/identity/client';

export type AccountStatus = 'unknown' | AccountLifecycleStatus;

// PRD-KC §6.4 / C-10 : tout statut métier connu autre que ACTIVE bloque l'accès
// (UX uniquement — le backend reste autorité, SEC-01/02). Enum aligné sur
// `fr.ece.identity_service.enums.AccountStatus`.
const BLOCKED_ACCOUNT_STATUSES: ReadonlySet<AccountStatus> = new Set([
  'PENDING_VERIFICATION',
  'SUSPENDED',
  'DISABLED',
  'DELETED',
  'ANONYMIZED',
]);

export const isAccountBlocked = (status: AccountStatus): boolean =>
  BLOCKED_ACCOUNT_STATUSES.has(status);

// Vérifie le statut du compte ASPEN via Identity Service (PRD §8, AUR-012) :
// `GET /api/v1/identities/me` fournit le statut dans `UserIdentityResponse.status`.
export async function fetchAccountStatus(_accessToken: string): Promise<AccountStatus> {
  if (!identityClient) {
    return 'ACTIVE';
  }
  try {
    const identity = await getMyIdentity();
    return identity.status;
  } catch {
    return 'unknown';
  }
}
