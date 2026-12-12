import { MemoryRouter } from 'react-router';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from 'services/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectsPage from './ProjectsPage';

const { listProjectsMock, listOrganizationsMock } = vi.hoisted(() => ({
  listProjectsMock: vi.fn(),
  listOrganizationsMock: vi.fn(),
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/project-management/client', () => ({
  projectManagementConfigured: true,
  listProjects: (...args: unknown[]) => listProjectsMock(...args),
  listOrganizations: (...args: unknown[]) => listOrganizationsMock(...args),
  createProject: vi.fn(),
  updateProject: vi.fn(),
}));

const projectFixture = {
  id: 'p1',
  organizationId: 'o1',
  creatorUserId: 'u1',
  name: 'Refonte ASPEN',
  description: null,
  status: 'ACTIVE' as const,
  startDate: '2026-01-01',
  endDate: null,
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
    <MemoryRouter initialEntries={['/app/projects']}>
      <ProjectsPage />
    </MemoryRouter>,
  );

describe('ProjectsPage', () => {
  beforeEach(() => {
    listProjectsMock.mockReset();
    listOrganizationsMock.mockReset();
  });

  it('affiche les projets renvoyés par le service', async () => {
    listProjectsMock.mockResolvedValue(pageOf([projectFixture]));
    renderPage();

    expect(await screen.findByText('Refonte ASPEN')).toBeInTheDocument();
    expect(screen.getByText('1 projet')).toBeInTheDocument();
    expect(listProjectsMock).toHaveBeenCalledWith(expect.objectContaining({ page: 0, size: 20 }));
  });

  it('affiche l’état vide quand aucun projet', async () => {
    listProjectsMock.mockResolvedValue(pageOf([]));
    renderPage();

    expect(await screen.findByText('Aucun projet')).toBeInTheDocument();
  });

  it('affiche l’état interdit sur 403', async () => {
    listProjectsMock.mockRejectedValue(new ApiError('refusé', 403));
    renderPage();

    expect(await screen.findByText('Accès refusé')).toBeInTheDocument();
  });

  it('affiche l’état erreur avec retry sur erreur réseau', async () => {
    listProjectsMock.mockRejectedValueOnce(new Error('network'));
    renderPage();

    expect(await screen.findByText('Chargement impossible')).toBeInTheDocument();

    listProjectsMock.mockResolvedValueOnce(pageOf([projectFixture]));
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Refonte ASPEN')).toBeInTheDocument();
  });

  it('ouvre le dialogue de création et appelle createProject', async () => {
    listProjectsMock.mockResolvedValue(pageOf([projectFixture]));
    listOrganizationsMock.mockResolvedValue(
      pageOf([{ id: 'o1', name: 'ASPEN Corp', status: 'ACTIVE' }]),
    );
    const { createProject } = await import('services/project-management/client');
    vi.mocked(createProject).mockResolvedValue(projectFixture);

    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Nouveau projet' }));

    const dialog = await screen.findByRole('dialog');
    const nameInput = within(dialog).getByLabelText(/Nom/);
    await userEvent.type(nameInput, 'Nouveau projet test');
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    await waitFor(() =>
      expect(createProject).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'o1', name: 'Nouveau projet test' }),
      ),
    );
  });
});
