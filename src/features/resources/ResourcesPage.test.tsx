import { MemoryRouter, Route, Routes } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ResourcesPage from './ResourcesPage';

const {
  getProjectMock,
  listResourcesMock,
  listResourceAssignmentsMock,
  listWorkItemsMock,
  listLoadConflictsMock,
  listOverloadExceptionsMock,
  listCalendarsMock,
  projectManagementConfiguredMock,
} = vi.hoisted(() => ({
  getProjectMock: vi.fn(),
  listResourcesMock: vi.fn(),
  listResourceAssignmentsMock: vi.fn(),
  listWorkItemsMock: vi.fn(),
  listLoadConflictsMock: vi.fn(),
  listOverloadExceptionsMock: vi.fn(),
  listCalendarsMock: vi.fn(),
  projectManagementConfiguredMock: { value: true },
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/project-management/client', () => ({
  get projectManagementConfigured() {
    return projectManagementConfiguredMock.value;
  },
  getProject: (...args: unknown[]) => getProjectMock(...args),
  listResources: (...args: unknown[]) => listResourcesMock(...args),
  listResourceAssignments: (...args: unknown[]) => listResourceAssignmentsMock(...args),
  listWorkItems: (...args: unknown[]) => listWorkItemsMock(...args),
  listLoadConflicts: (...args: unknown[]) => listLoadConflictsMock(...args),
  listOverloadExceptions: (...args: unknown[]) => listOverloadExceptionsMock(...args),
  listCalendars: (...args: unknown[]) => listCalendarsMock(...args),
  recalculateScheduling: vi.fn(),
}));

const projectFixture = {
  id: 'p1',
  organizationId: 'o1',
  creatorUserId: 'u1',
  name: 'Refonte ASPEN',
  description: null,
  status: 'ACTIVE' as const,
  startDate: null,
  endDate: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const resourceFixture = {
  id: 'r1',
  projectId: 'p1',
  type: 'HUMAN' as const,
  name: 'Développeur senior',
  capacity: 40,
  availability: null,
  cost: 500,
  calendarId: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 500,
  totalElements: items.length,
  totalPages: 1,
  first: true,
  last: true,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/projects/p1/resources']}>
      <Routes>
        <Route path="/app/projects/:projectId/resources" element={<ResourcesPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('ResourcesPage', () => {
  beforeEach(() => {
    getProjectMock.mockReset().mockResolvedValue(projectFixture);
    listResourcesMock.mockReset().mockResolvedValue(pageOf([resourceFixture]));
    listResourceAssignmentsMock.mockReset().mockResolvedValue(pageOf([]));
    listWorkItemsMock.mockReset().mockResolvedValue(pageOf([]));
    listLoadConflictsMock.mockReset().mockResolvedValue([]);
    listOverloadExceptionsMock.mockReset().mockResolvedValue(pageOf([]));
    listCalendarsMock.mockReset().mockResolvedValue(pageOf([]));
    projectManagementConfiguredMock.value = true;
  });

  it('affiche les ressources du projet dans l’onglet par défaut', async () => {
    renderPage();

    expect(await screen.findByText('Développeur senior')).toBeInTheDocument();
    expect(screen.getByText('Ressources — Refonte ASPEN')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Surcharge' })).toBeInTheDocument();
  });

  it('bascule vers l’onglet Surcharge', async () => {
    renderPage();
    await screen.findByText('Développeur senior');

    await userEvent.click(screen.getByRole('tab', { name: 'Surcharge' }));

    expect(screen.getByRole('tab', { name: 'Surcharge', selected: true })).toBeInTheDocument();
  });

  it('affiche l’état vide des conflits de charge', async () => {
    renderPage();
    await screen.findByText('Développeur senior');
    await userEvent.click(screen.getByRole('tab', { name: 'Surcharge' }));

    expect(await screen.findByText('Aucun conflit de charge détecté.')).toBeInTheDocument();
  });
});
