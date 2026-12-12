import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfilePage from './ProfilePage';

const {
  getMyIdentityMock,
  getMyProfessionalProfileMock,
  listMyContactsMock,
  listMySessionsMock,
  getMyCurrentSessionMock,
  getMySessionHistoryMock,
  updateMyIdentityMock,
  identityConfiguredMock,
} = vi.hoisted(() => ({
  getMyIdentityMock: vi.fn(),
  getMyProfessionalProfileMock: vi.fn(),
  listMyContactsMock: vi.fn(),
  listMySessionsMock: vi.fn(),
  getMyCurrentSessionMock: vi.fn(),
  getMySessionHistoryMock: vi.fn(),
  updateMyIdentityMock: vi.fn(),
  identityConfiguredMock: { value: true },
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/identity/client', () => ({
  get identityConfigured() {
    return identityConfiguredMock.value;
  },
  getMyIdentity: (...args: unknown[]) => getMyIdentityMock(...args),
  getMyProfessionalProfile: (...args: unknown[]) => getMyProfessionalProfileMock(...args),
  listMyContacts: (...args: unknown[]) => listMyContactsMock(...args),
  listMySessions: (...args: unknown[]) => listMySessionsMock(...args),
  getMyCurrentSession: (...args: unknown[]) => getMyCurrentSessionMock(...args),
  getMySessionHistory: (...args: unknown[]) => getMySessionHistoryMock(...args),
  updateMyIdentity: (...args: unknown[]) => updateMyIdentityMock(...args),
  initiateMyEmailChange: vi.fn(),
  addMyContact: vi.fn(),
  deleteMyContact: vi.fn(),
  patchMyProfessionalProfile: vi.fn(),
  revokeMySession: vi.fn(),
  revokeMyOtherSessions: vi.fn(),
}));

const identityFixture = {
  id: 'u1',
  email: 'demo@aspen.dev',
  pendingEmail: null,
  emailVerified: true,
  firstName: 'Demo',
  lastName: 'User',
  phoneNumber: '+33600000000',
  status: 'ACTIVE' as const,
  accountType: 'STANDARD' as const,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  operationId: null,
};

const sessionFixture = {
  id: 'sess-12345678-aaaa',
  userId: 'u1',
  current: true,
  status: 'ACTIVE' as const,
  clientId: 'aspen-frontend',
  ipAddress: '127.0.0.1',
  userAgent: 'Vitest Browser',
  startedAt: '2026-01-01T10:00:00Z',
  lastSeenAt: '2026-01-01T12:00:00Z',
  endedAt: null,
};

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 50,
  totalElements: items.length,
  totalPages: 1,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/profile']}>
      <ProfilePage />
    </MemoryRouter>,
  );

describe('ProfilePage', () => {
  beforeEach(() => {
    getMyIdentityMock.mockReset().mockResolvedValue(identityFixture);
    getMyProfessionalProfileMock.mockReset().mockResolvedValue(null);
    listMyContactsMock.mockReset().mockResolvedValue([]);
    listMySessionsMock.mockReset().mockResolvedValue(pageOf([sessionFixture]));
    getMyCurrentSessionMock.mockReset().mockResolvedValue(sessionFixture);
    getMySessionHistoryMock.mockReset().mockResolvedValue(pageOf([]));
    updateMyIdentityMock.mockReset();
    identityConfiguredMock.value = true;
  });

  it('affiche l’identité du compte', async () => {
    renderPage();

    expect(await screen.findByText('demo@aspen.dev')).toBeInTheDocument();
    expect(screen.getByText('Actif')).toBeInTheDocument();
    expect(screen.getByText('Profil professionnel')).toBeInTheDocument();
  });

  it('modifie le profil via PATCH /identities/me', async () => {
    updateMyIdentityMock.mockResolvedValue(identityFixture);
    renderPage();
    await screen.findByText('demo@aspen.dev');

    await userEvent.click(screen.getAllByRole('button', { name: 'Modifier' })[0]);
    const firstName = screen.getByLabelText(/Prénom/);
    await userEvent.clear(firstName);
    await userEvent.type(firstName, 'Alice');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Profil mis à jour.')).toBeInTheDocument();
    expect(updateMyIdentityMock).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: 'Alice' }),
    );
  });

  it('affiche les sessions avec badge « Actuelle »', async () => {
    renderPage();
    await screen.findByText('demo@aspen.dev');

    expect(await screen.findByText('Actuelle')).toBeInTheDocument();
    expect(screen.getByText('127.0.0.1')).toBeInTheDocument();
  });

  it('affiche l’état info quand Identity n’est pas configuré', () => {
    identityConfiguredMock.value = false;
    renderPage();

    expect(screen.getByText('Identity Service non configuré')).toBeInTheDocument();
  });
});
