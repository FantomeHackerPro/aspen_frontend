import { identityClient } from 'services/identity/client';
import type { AccountLifecycleStatus } from 'services/identity/client';

export type AccountStatus = 'unknown' | AccountLifecycleStatus;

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
