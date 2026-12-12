import { MemoryRouter, Route, Routes } from 'react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPage from './AdminPage';

const {
  listAdminIdentitiesMock,
  suspendIdentityMock,
  listUserSessionsForAdminMock,
  revokeUserSessionForAdminMock,
  revokeAllUserSessionsForAdminMock,
  listAccountOperationsMock,
  retryAccountOperationMock,
  identityConfiguredMock,
} = vi.hoisted(() => ({
  listAdminIdentitiesMock: vi.fn(),
  suspendIdentityMock: vi.fn(),
  listUserSessionsForAdminMock: vi.fn(),
  revokeUserSessionForAdminMock: vi.fn(),
  revokeAllUserSessionsForAdminMock: vi.fn(),
  listAccountOperationsMock: vi.fn(),
  retryAccountOperationMock: vi.fn(),
  identityConfiguredMock: { value: true },
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/identity/client', () => ({
  get identityConfigured() {
    return identityConfiguredMock.value;
  },
  listAdminIdentities: (...args: unknown[]) => listAdminIdentitiesMock(...args),
  suspendIdentity: (...args: unknown[]) => suspendIdentityMock(...args),
  reactivateIdentity: vi.fn(),
  disableIdentity: vi.fn(),
  softDeleteIdentity: vi.fn(),
  listUserSessionsForAdmin: (...args: unknown[]) => listUserSessionsForAdminMock(...args),
  revokeUserSessionForAdmin: (...args: unknown[]) => revokeUserSessionForAdminMock(...args),
  revokeAllUserSessionsForAdmin: (...args: unknown[]) => revokeAllUserSessionsForAdminMock(...args),
  listAccountOperations: (...args: unknown[]) => listAccountOperationsMock(...args),
  retryAccountOperation: (...args: unknown[]) => retryAccountOperationMock(...args),
}));

const identityFixture = {
  id: 'u1',
  email: 'admin.target@aspen.dev',
  pendingEmail: null,
  emailVerified: true,
  firstName: 'Ada',
  lastName: 'Admin',
  phoneNumber: null,
  status: 'ACTIVE' as const,
  accountType: 'STANDARD' as const,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  operationId: null,
};

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  first: true,
  last: true,
});

const renderAdmin = (path = '/app/admin') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/app/admin" element={<AdminPage />} />
        <Route path="/app/admin/:section" element={<AdminPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    identityConfiguredMock.value = true;
    listAdminIdentitiesMock.mockResolvedValue(pageOf([identityFixture]));
    listAccountOperationsMock.mockResolvedValue(pageOf([]));
    listUserSessionsForAdminMock.mockResolvedValue(pageOf([]));
    suspendIdentityMock.mockResolvedValue(identityFixture);
  });

  it('affiche la liste des identités', async () => {
    renderAdmin();
    expect(await screen.findByText('admin.target@aspen.dev')).toBeInTheDocument();
    expect(screen.getByText('Ada Admin')).toBeInTheDocument();
    expect(listAdminIdentitiesMock).toHaveBeenCalled();
  });

  it('affiche un état interdit sur 403', async () => {
    const { ApiError } = await import('services/http');
    listAdminIdentitiesMock.mockRejectedValue(new ApiError('Forbidden', 403));
    renderAdmin();
    expect(await screen.findByText('Accès refusé')).toBeInTheDocument();
  });

  it('suspend un compte via POST /admin/identities/{id}/suspension', async () => {
    const user = userEvent.setup();
    renderAdmin();
    await screen.findByText('admin.target@aspen.dev');

    await user.click(screen.getByRole('button', { name: 'Actions pour admin.target@aspen.dev' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Suspendre' }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Suspendre' }));

    await waitFor(() => {
      expect(suspendIdentityMock).toHaveBeenCalledWith('u1', { reason: undefined });
    });
    expect(await screen.findByText(/Suspendre/)).toBeInTheDocument();
  });
});
