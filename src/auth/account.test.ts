import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchAccountStatus, isAccountBlocked } from './account';
import type { AccountStatus } from './account';

const getMock = vi.hoisted(() => vi.fn());

vi.mock('services/identity/client', () => ({
  identityClient: { get: getMock },
}));

describe('isAccountBlocked', () => {
  it.each<AccountStatus>(['pending', 'rejected', 'suspended', 'disabled', 'provisioning_failed'])(
    'bloque le statut %s',
    (status) => {
      expect(isAccountBlocked(status)).toBe(true);
    },
  );

  it.each<AccountStatus>(['approved', 'active', 'unknown'])(
    'laisse passer le statut %s',
    (status) => {
      expect(isAccountBlocked(status)).toBe(false);
    },
  );
});

describe('fetchAccountStatus', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('retourne le statut fourni par Identity', async () => {
    getMock.mockResolvedValue({ status: 'suspended' });
    await expect(fetchAccountStatus('tok')).resolves.toBe('suspended');
    expect(getMock).toHaveBeenCalledWith('/account/status');
  });

  it('retourne unknown si Identity est injoignable', async () => {
    getMock.mockRejectedValue(new Error('network'));
    await expect(fetchAccountStatus('tok')).resolves.toBe('unknown');
  });
});
