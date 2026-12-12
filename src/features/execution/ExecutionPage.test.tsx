import { MemoryRouter, Route, Routes } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ExecutionPage from './ExecutionPage';

const {
  getProjectMock,
  listProgressMock,
  getScheduleViewMock,
  listExecutionVariancesMock,
  listExecutionUpdatesMock,
  listWorkItemsMock,
  projectManagementConfiguredMock,
} = vi.hoisted(() => ({
  getProjectMock: vi.fn(),
  listProgressMock: vi.fn(),
  getScheduleViewMock: vi.fn(),
  listExecutionVariancesMock: vi.fn(),
  listExecutionUpdatesMock: vi.fn(),
  listWorkItemsMock: vi.fn(),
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
  listProgress: (...args: unknown[]) => listProgressMock(...args),
  getScheduleView: (...args: unknown[]) => getScheduleViewMock(...args),
  listExecutionVariances: (...args: unknown[]) => listExecutionVariancesMock(...args),
  listExecutionUpdates: (...args: unknown[]) => listExecutionUpdatesMock(...args),
  listWorkItems: (...args: unknown[]) => listWorkItemsMock(...args),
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
    <MemoryRouter initialEntries={['/app/projects/p1/execution']}>
      <Routes>
        <Route path="/app/projects/:projectId/execution" element={<ExecutionPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('ExecutionPage', () => {
  beforeEach(() => {
    getProjectMock.mockReset().mockResolvedValue(projectFixture);
    listProgressMock.mockReset().mockResolvedValue([
      {
        workItemId: 'w1',
        name: 'Conception',
        parentId: null,
        ownProgress: 40,
        progress: 40,
        status: 'IN_PROGRESS' as const,
        hasChildren: false,
      },
    ]);
    getScheduleViewMock.mockReset().mockResolvedValue({ projectId: 'p1', totalRows: 0, rows: [] });
    listExecutionVariancesMock.mockReset().mockResolvedValue([]);
    listExecutionUpdatesMock.mockReset().mockResolvedValue(pageOf([]));
    listWorkItemsMock.mockReset().mockResolvedValue(pageOf([]));
    projectManagementConfiguredMock.value = true;
  });

  it('affiche l’avancement du projet dans l’onglet par défaut', async () => {
    renderPage();

    expect(await screen.findByText('Conception')).toBeInTheDocument();
    expect(screen.getByText('Exécution — Refonte ASPEN')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Mises à jour' })).toBeInTheDocument();
  });

  it('affiche le planning réel dans son onglet', async () => {
    renderPage();
    await screen.findByText('Conception');
    await userEvent.click(screen.getByRole('tab', { name: 'Planning réel' }));

    expect(await screen.findByText('Aucune ligne de planning.')).toBeInTheDocument();
  });

  it('affiche les écarts planifié/réalisé', async () => {
    listExecutionVariancesMock.mockResolvedValue([
      {
        workItemId: 'w1',
        workItemName: 'Conception',
        plannedStart: '2026-01-01',
        plannedEnd: '2026-01-10',
        actualStart: '2026-01-02',
        actualEnd: null,
        startVarianceDays: 1,
        endVarianceDays: null,
        durationVarianceDays: null,
        status: 'IN_PROGRESS' as const,
        progress: 40,
      },
    ]);
    renderPage();
    await screen.findByText('Conception');
    await userEvent.click(screen.getByRole('tab', { name: 'Écarts' }));

    const rows = await screen.findAllByText('Conception');
    expect(rows.length).toBeGreaterThan(0);
    expect(screen.getByRole('tab', { name: 'Écarts', selected: true })).toBeInTheDocument();
  });
});
