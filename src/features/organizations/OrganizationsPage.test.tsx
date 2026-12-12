import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import { ApiError } from 'services/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OrganizationsPage from './OrganizationsPage';

const { listOrganizationsMock } = vi.hoisted(() => ({
  listOrganizationsMock: vi.fn(),
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/project-management/client', () => ({
  projectManagementConfigured: true,
  listOrganizations: (...args: unknown[]) => listOrganizationsMock(...args),
  createOrganization: vi.fn(),
  updateOrganization: vi.fn(),
}));

const organizationFixture = {
  id: 'o1',
  name: 'ASPEN Corp',
  description: null,
  status: 'ACTIVE' as const,
  ownerUserId: 'u1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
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

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/organizations']}>
      <OrganizationsPage />
    </MemoryRouter>,
  );

describe('OrganizationsPage', () => {
  beforeEach(() => {
    listOrganizationsMock.mockReset();
  });

  it('affiche les organisations renvoyées par le service', async () => {
    listOrganizationsMock.mockResolvedValue(pageOf([organizationFixture]));
    renderPage();

    expect(await screen.findByText('ASPEN Corp')).toBeInTheDocument();
    expect(screen.getByText('1 organisation')).toBeInTheDocument();
    expect(listOrganizationsMock).toHaveBeenCalledWith(
      expect.objectContaining({ page: 0, size: 20 }),
    );
  });

  it('affiche l’état vide quand aucune organisation', async () => {
    listOrganizationsMock.mockResolvedValue(pageOf([]));
    renderPage();

    expect(await screen.findByText('Aucune organisation')).toBeInTheDocument();
  });

  it('affiche l’état interdit sur 403', async () => {
    listOrganizationsMock.mockRejectedValue(new ApiError('refusé', 403));
    renderPage();

    expect(await screen.findByText('Accès refusé')).toBeInTheDocument();
  });

  it('affiche l’état erreur avec retry', async () => {
    listOrganizationsMock.mockRejectedValueOnce(new Error('network'));
    renderPage();

    expect(await screen.findByText('Chargement impossible')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
});
