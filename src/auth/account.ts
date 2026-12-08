import { identityClient } from 'services/identity/client';
import type { AccountLifecycleStatus } from 'services/identity/client';

export type AccountStatus = 'unknown' | AccountLifecycleStatus;

// PRD-KC §6.4 / C-10 : tout statut métier connu autre que approved/active bloque
// l'accès (UX uniquement — le backend reste autorité, SEC-01/02).
const BLOCKED_ACCOUNT_STATUSES: ReadonlySet<AccountStatus> = new Set([
  'pending',
  'rejected',
  'suspended',
  'disabled',
  'provisioning_failed',
]);

export const isAccountBlocked = (status: AccountStatus): boolean =>
  BLOCKED_ACCOUNT_STATUSES.has(status);

// Vérifie le statut du compte ASPEN via Identity Service (PRD §8, AUR-012).
// Sans contrat OpenAPI ni URL configurée : 'active' par défaut (stub Q-04).
export async function fetchAccountStatus(_accessToken: string): Promise<AccountStatus> {
  if (!identityClient) {
    return 'active';
  }
  try {
    const response = await identityClient.get<{ status: AccountLifecycleStatus }>(
      '/account/status',
    );
    return response.status;
  } catch {
    return 'unknown';
  }
}
