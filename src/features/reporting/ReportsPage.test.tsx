import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReportsPage from './ReportsPage';

const {
  listProjectsMock,
  getProjectDashboardMock,
  getScheduleViewMock,
  listReportProgressMock,
  exportProjectReportMock,
  projectManagementConfiguredMock,
} = vi.hoisted(() => ({
  listProjectsMock: vi.fn(),
  getProjectDashboardMock: vi.fn(),
  getScheduleViewMock: vi.fn(),
  listReportProgressMock: vi.fn(),
  exportProjectReportMock: vi.fn(),
  projectManagementConfiguredMock: { value: true },
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/project-management/client', () => ({
  get projectManagementConfigured() {
    return projectManagementConfiguredMock.value;
  },
  listProjects: (...args: unknown[]) => listProjectsMock(...args),
  getProjectDashboard: (...args: unknown[]) => getProjectDashboardMock(...args),
  getScheduleView: (...args: unknown[]) => getScheduleViewMock(...args),
  listReportProgress: (...args: unknown[]) => listReportProgressMock(...args),
  exportProjectReport: (...args: unknown[]) => exportProjectReportMock(...args),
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

const dashboardFixture = {
  projectId: 'p1',
  totalWorkItems: 12,
  workItemsByStatus: { TODO: 4, IN_PROGRESS: 5, DONE: 3 },
  overallProgress: 42.4,
  completedWorkItems: 3,
  startedWorkItems: 5,
  lateWorkItems: 1,
  budget: [{ currency: 'EUR', budgetTotal: 100000, actualCostTotal: 90000, variance: -10000 }],
};

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 100,
  totalElements: items.length,
  totalPages: 1,
  first: true,
  last: true,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/reports']}>
      <ReportsPage />
    </MemoryRouter>,
  );

describe('ReportsPage', () => {
  beforeEach(() => {
    listProjectsMock.mockReset().mockResolvedValue(pageOf([projectFixture]));
    getProjectDashboardMock.mockReset().mockResolvedValue(dashboardFixture);
    getScheduleViewMock.mockReset().mockResolvedValue({ projectId: 'p1', totalRows: 0, rows: [] });
    listReportProgressMock.mockReset().mockResolvedValue([]);
    exportProjectReportMock.mockReset();
    projectManagementConfiguredMock.value = true;
  });

  it('affiche la synthèse du premier projet', async () => {
    renderPage();

    expect(await screen.findByText('Synthèse — Refonte ASPEN')).toBeInTheDocument();
    expect(await screen.findByText('42 %')).toBeInTheDocument();
  });

  it('affiche l’état vide sans projet', async () => {
    listProjectsMock.mockResolvedValue(pageOf([]));
    renderPage();

    expect(await screen.findByText('Aucun projet')).toBeInTheDocument();
  });

  it('exporte le rapport du projet sélectionné', async () => {
    exportProjectReportMock.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }));
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    renderPage();
    await screen.findByText('Synthèse — Refonte ASPEN');

    await userEvent.click(screen.getByRole('button', { name: 'Exporter le rapport (PDF)' }));

    expect(await screen.findByText('Rapport exporté.')).toBeInTheDocument();
    expect(exportProjectReportMock).toHaveBeenCalledWith('p1', { format: 'pdf' });
    expect(createObjectURL).toHaveBeenCalled();
  });
});
