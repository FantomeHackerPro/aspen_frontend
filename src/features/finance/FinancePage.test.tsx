import { MemoryRouter, Route, Routes } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FinancePage from './FinancePage';

const {
  getProjectMock,
  listBudgetsMock,
  listCostsMock,
  listBudgetVariancesMock,
  listWorkItemsMock,
  listResourcesMock,
  projectManagementConfiguredMock,
} = vi.hoisted(() => ({
  getProjectMock: vi.fn(),
  listBudgetsMock: vi.fn(),
  listCostsMock: vi.fn(),
  listBudgetVariancesMock: vi.fn(),
  listWorkItemsMock: vi.fn(),
  listResourcesMock: vi.fn(),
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
  listBudgets: (...args: unknown[]) => listBudgetsMock(...args),
  listCosts: (...args: unknown[]) => listCostsMock(...args),
  listBudgetVariances: (...args: unknown[]) => listBudgetVariancesMock(...args),
  listWorkItems: (...args: unknown[]) => listWorkItemsMock(...args),
  listResources: (...args: unknown[]) => listResourcesMock(...args),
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

const budgetFixture = {
  id: 'b1',
  projectId: 'p1',
  type: 'INITIAL' as const,
  currency: 'EUR',
  amount: 120000,
  periodStart: null,
  periodEnd: null,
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
    <MemoryRouter initialEntries={['/app/projects/p1/finance']}>
      <Routes>
        <Route path="/app/projects/:projectId/finance" element={<FinancePage />} />
      </Routes>
    </MemoryRouter>,
  );

describe('FinancePage', () => {
  beforeEach(() => {
    getProjectMock.mockReset().mockResolvedValue(projectFixture);
    listBudgetsMock.mockReset().mockResolvedValue(pageOf([budgetFixture]));
    listCostsMock.mockReset().mockResolvedValue(pageOf([]));
    listBudgetVariancesMock.mockReset().mockResolvedValue([]);
    listWorkItemsMock.mockReset().mockResolvedValue(pageOf([]));
    listResourcesMock.mockReset().mockResolvedValue(pageOf([]));
    projectManagementConfiguredMock.value = true;
  });

  it('affiche les budgets du projet dans l’onglet par défaut', async () => {
    renderPage();

    expect(await screen.findByText('Initial')).toBeInTheDocument();
    expect(screen.getByText('Finances — Refonte ASPEN')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Écarts' })).toBeInTheDocument();
  });

  it('affiche les écarts budgétaires par devise', async () => {
    listBudgetVariancesMock.mockResolvedValue([
      {
        currency: 'EUR',
        budgetTotal: 120000,
        plannedCostTotal: 110000,
        actualCostTotal: 125000,
        variance: 5000,
      },
    ]);
    renderPage();
    await screen.findByText('Initial');
    await userEvent.click(screen.getByRole('tab', { name: 'Écarts' }));

    expect(
      await screen.findByText('Écart = coûts réels − budget, par devise.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('EUR').length).toBeGreaterThan(0);
  });

  it('bascule vers l’onglet Coûts', async () => {
    renderPage();
    await screen.findByText('Initial');

    await userEvent.click(screen.getByRole('tab', { name: 'Coûts' }));

    expect(screen.getByRole('tab', { name: 'Coûts', selected: true })).toBeInTheDocument();
    expect(await screen.findByText('Aucun coût enregistré.')).toBeInTheDocument();
  });
});
