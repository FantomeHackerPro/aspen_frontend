import { MemoryRouter, Route, Routes } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PlanningPage from './PlanningPage';

const {
  getProjectMock,
  listWorkItemsMock,
  listMilestonesMock,
  recalculateSchedulingMock,
  projectManagementConfiguredMock,
} = vi.hoisted(() => ({
  getProjectMock: vi.fn(),
  listWorkItemsMock: vi.fn(),
  listMilestonesMock: vi.fn(),
  recalculateSchedulingMock: vi.fn(),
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
  listWorkItems: (...args: unknown[]) => listWorkItemsMock(...args),
  recalculateScheduling: (...args: unknown[]) => recalculateSchedulingMock(...args),
  listMilestones: (...args: unknown[]) => listMilestonesMock(...args),
  listDependencies: vi.fn(),
  listConstraints: vi.fn(),
  listCalendars: vi.fn(),
  listCalendarExceptions: vi.fn(),
  listBaselines: vi.fn(),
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

const workItemFixture = {
  id: 'w1',
  projectId: 'p1',
  parentId: null,
  type: 'TASK' as const,
  name: 'Conception',
  description: null,
  duration: 5,
  plannedStart: null,
  plannedEnd: null,
  status: 'TODO' as const,
  sortOrder: 0,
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
    <MemoryRouter initialEntries={['/app/projects/p1/planning']}>
      <Routes>
        <Route path="/app/projects/:projectId/planning" element={<PlanningPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('PlanningPage', () => {
  beforeEach(() => {
    getProjectMock.mockReset().mockResolvedValue(projectFixture);
    listWorkItemsMock.mockReset().mockResolvedValue(pageOf([workItemFixture]));
    listMilestonesMock.mockReset().mockResolvedValue(pageOf([]));
    recalculateSchedulingMock.mockReset();
    projectManagementConfiguredMock.value = true;
  });

  it('affiche le WBS du projet dans l’onglet par défaut', async () => {
    renderPage();

    expect(await screen.findByText('Conception')).toBeInTheDocument();
    expect(screen.getByText('Planification — Refonte ASPEN')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Jalons' })).toBeInTheDocument();
  });

  it('bascule vers l’onglet Jalons', async () => {
    renderPage();
    await screen.findByText('Conception');

    await userEvent.click(screen.getByRole('tab', { name: 'Jalons' }));

    expect(screen.getByRole('tab', { name: 'Jalons', selected: true })).toBeInTheDocument();
  });

  it('déclenche le recalcul d’ordonnancement', async () => {
    recalculateSchedulingMock.mockResolvedValue({
      projectId: 'p1',
      calculatedAt: '2026-01-01T00:00:00Z',
      updatedActivities: 3,
      criticalPath: [],
      warnings: [],
    });
    renderPage();
    await screen.findByText('Conception');

    await userEvent.click(screen.getByRole('button', { name: 'Recalculer l’ordonnancement' }));

    expect(await screen.findByText(/Ordonnancement recalculé/)).toBeInTheDocument();
    expect(recalculateSchedulingMock).toHaveBeenCalledWith('p1');
  });
});
