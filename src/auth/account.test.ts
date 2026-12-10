import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAccountStatus, isAccountBlocked } from './account';
import type { AccountStatus } from './account';

const getMyIdentityMock = vi.hoisted(() => vi.fn());

vi.mock('services/identity/client', () => ({
  identityClient: {},
  getMyIdentity: getMyIdentityMock,
}));

describe('isAccountBlocked', () => {
  it.each<AccountStatus>([
    'PENDING_VERIFICATION',
    'SUSPENDED',
    'DISABLED',
    'DELETED',
    'ANONYMIZED',
  ])('bloque le statut %s', (status) => {
    expect(isAccountBlocked(status)).toBe(true);
  });

  it.each<AccountStatus>(['ACTIVE', 'unknown'])('laisse passer le statut %s', (status) => {
    expect(isAccountBlocked(status)).toBe(false);
  });
});

describe('fetchAccountStatus', () => {
  beforeEach(() => {
    getMyIdentityMock.mockReset();
  });

  it('retourne le statut fourni par Identity (identities/me)', async () => {
    getMyIdentityMock.mockResolvedValue({ status: 'SUSPENDED' });
    await expect(fetchAccountStatus('tok')).resolves.toBe('SUSPENDED');
    expect(getMyIdentityMock).toHaveBeenCalledOnce();
  });

  it('retourne unknown si Identity est injoignable', async () => {
    getMyIdentityMock.mockRejectedValue(new Error('network'));
    await expect(fetchAccountStatus('tok')).resolves.toBe('unknown');
  });
});
