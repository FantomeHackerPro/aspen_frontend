import { ApiError } from 'services/http';
import { setAccessTokenProvider } from 'services/http/token';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_PROJECT_API_BASE_URL', 'https://pm.example.com');

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const pageOf = (content: unknown[]) => ({
  content,
  page: 0,
  size: 20,
  totalElements: content.length,
  totalPages: 1,
  first: true,
  last: true,
});

const organizationFixture = {
  id: 'o1',
  name: 'ASPEN Corp',
  description: null,
  status: 'ACTIVE',
  ownerUserId: 'u1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('project-management client', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    setAccessTokenProvider(() => Promise.resolve('pm-token'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('est configuré quand VITE_PROJECT_API_BASE_URL est définie', async () => {
    const mod = await import('./client');
    expect(mod.projectManagementConfigured).toBe(true);
    expect(mod.projectManagementClient).not.toBeNull();
  });

  it('listOrganizations appelle /api/v1/organizations avec Bearer et la pagination', async () => {
    fetchMock.mockResolvedValue(jsonResponse(pageOf([organizationFixture])));
    const { listOrganizations } = await import('./client');

    const page = await listOrganizations({ page: 0, size: 20 });

    expect(page.items).toEqual([organizationFixture]);
    expect(page.first).toBe(true);
    expect(page.last).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/organizations');
    expect(url.searchParams.get('size')).toBe('20');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer pm-token');
  });

  it('listOrganizations rejette un élément hors contrat', async () => {
    fetchMock.mockResolvedValue(jsonResponse(pageOf([{ id: 'o1', name: 'X', status: 'UNKNOWN' }])));
    const { listOrganizations } = await import('./client');

    await expect(listOrganizations()).rejects.toThrow(/PM invalide/);
  });

  it('getOrganization valide et renvoie l\u2019organisation', async () => {
    fetchMock.mockResolvedValue(jsonResponse(organizationFixture));
    const { getOrganization } = await import('./client');

    const organization = await getOrganization('o1');

    expect(organization.name).toBe('ASPEN Corp');
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/organizations/o1');
  });

  it('listOrganizationMembers appelle le sous-chemin /members', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        pageOf([
          {
            id: 'm1',
            organizationId: 'o1',
            userId: 'u2',
            status: 'ACTIVE',
            joinedAt: '2026-01-02T00:00:00Z',
            createdAt: '2026-01-02T00:00:00Z',
            updatedAt: '2026-01-02T00:00:00Z',
          },
        ]),
      ),
    );
    const { listOrganizationMembers } = await import('./client');

    const page = await listOrganizationMembers('o1');

    expect(page.items[0].userId).toBe('u2');
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/organizations/o1/members');
  });

  it('listOrganizationInvitations rejette un statut hors contrat', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        pageOf([
          {
            id: 'i1',
            organizationId: 'o1',
            inviteeUserId: null,
            inviteeEmail: 'x@aspen.dev',
            invitedByUserId: 'u1',
            status: 'BOGUS',
            expiresAt: '2026-02-01T00:00:00Z',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ]),
      ),
    );
    const { listOrganizationInvitations } = await import('./client');

    await expect(listOrganizationInvitations('o1')).rejects.toThrow(/PM invalide/);
  });

  it('propage ApiError et conserve le correlationId backend (traceId)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          code: 'FORBIDDEN',
          message: 'refusé',
          correlationId: 'corr-42',
          timestamp: '2026-01-01T00:00:00Z',
          path: '/api/v1/organizations',
          details: [],
        },
        403,
      ),
    );
    const { listOrganizations } = await import('./client');

    const error = await listOrganizations().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).traceId).toBe('corr-42');
  });

  const projectFixture = {
    id: 'p1',
    organizationId: 'o1',
    creatorUserId: 'u1',
    name: 'Refonte ASPEN',
    description: null,
    status: 'ACTIVE',
    startDate: '2026-01-01',
    endDate: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const workItemFixture = {
    id: 'w1',
    projectId: 'p1',
    parentId: null,
    type: 'TASK',
    name: 'Conception',
    description: null,
    duration: 5,
    plannedStart: null,
    plannedEnd: null,
    status: 'TODO',
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  it('listProjects appelle /api/v1/projects avec le Bearer', async () => {
    fetchMock.mockResolvedValue(jsonResponse(pageOf([projectFixture])));
    const { listProjects } = await import('./client');

    const page = await listProjects({ size: 10 });

    expect(page.items).toEqual([projectFixture]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer pm-token');
  });

  it('getProject appelle /api/v1/projects/{id}', async () => {
    fetchMock.mockResolvedValue(jsonResponse(projectFixture));
    const { getProject } = await import('./client');

    const project = await getProject('p1');

    expect(project.status).toBe('ACTIVE');
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects/p1');
  });

  it('listProjectMembers appelle /projects/{id}/members', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        pageOf([
          {
            id: 'pm1',
            projectId: 'p1',
            userId: 'u2',
            role: 'MANAGER',
            status: 'ACTIVE',
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
          },
        ]),
      ),
    );
    const { listProjectMembers } = await import('./client');

    const page = await listProjectMembers('p1');

    expect(page.items[0].role).toBe('MANAGER');
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects/p1/members');
  });

  it('listWorkItems appelle le sous-chemin /work-items et rejette un type hors contrat', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([workItemFixture])));
    const { listWorkItems } = await import('./client');

    const page = await listWorkItems('p1');

    expect(page.items[0].sortOrder).toBe(0);
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects/p1/work-items');

    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([{ ...workItemFixture, type: 'EPIC' }])));
    await expect(listWorkItems('p1')).rejects.toThrow(/PM invalide/);
  });

  it('getWorkItem appelle /projects/{id}/work-items/{id}', async () => {
    fetchMock.mockResolvedValue(jsonResponse(workItemFixture));
    const { getWorkItem } = await import('./client');

    const item = await getWorkItem('p1', 'w1');

    expect(item.type).toBe('TASK');
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects/p1/work-items/w1');
  });

  it('listMilestones et getMilestone appellent les chemins de jalons', async () => {
    const milestoneFixture = {
      id: 'ms1',
      projectId: 'p1',
      workItemId: null,
      name: 'Livraison v1',
      date: '2026-03-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([milestoneFixture])));
    const { listMilestones, getMilestone } = await import('./client');

    const page = await listMilestones('p1');
    expect(page.items[0].name).toBe('Livraison v1');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/milestones');

    fetchMock.mockResolvedValueOnce(jsonResponse(milestoneFixture));
    const milestone = await getMilestone('p1', 'ms1');
    expect(milestone.id).toBe('ms1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/milestones/ms1');
  });

  const calendarFixture = {
    id: 'c1',
    projectId: 'p1',
    scope: 'PROJECT',
    scopeRefId: null,
    timezone: 'Europe/Paris',
    workingRules: { mon: true },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  it('listCalendars et getCalendar appellent les chemins de calendriers', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([calendarFixture])));
    const { listCalendars, getCalendar } = await import('./client');

    const page = await listCalendars('p1');
    expect(page.items[0].scope).toBe('PROJECT');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/calendars');

    fetchMock.mockResolvedValueOnce(jsonResponse(calendarFixture));
    const calendar = await getCalendar('p1', 'c1');
    expect(calendar.timezone).toBe('Europe/Paris');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/calendars/c1');
  });

  it('listCalendars rejette une portée hors contrat', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(pageOf([{ id: 'c1', projectId: 'p1', scope: 'GLOBAL', timezone: 'UTC' }])),
    );
    const { listCalendars } = await import('./client');

    await expect(listCalendars('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listCalendarExceptions appelle le sous-chemin /exceptions', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        pageOf([
          {
            id: 'e1',
            calendarId: 'c1',
            periodStart: '2026-05-01T00:00:00Z',
            periodEnd: '2026-05-02T00:00:00Z',
            type: 'HOLIDAY',
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
          },
        ]),
      ),
    );
    const { listCalendarExceptions } = await import('./client');

    const page = await listCalendarExceptions('p1', 'c1');
    expect(page.items[0].type).toBe('HOLIDAY');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/calendars/c1/exceptions');
  });

  it('listConstraints et getConstraint appellent les chemins de contraintes', async () => {
    const constraintFixture = {
      id: 'k1',
      projectId: 'p1',
      workItemId: 'w1',
      type: 'ASAP',
      constraintDate: null,
      parameters: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([constraintFixture])));
    const { listConstraints, getConstraint } = await import('./client');

    const page = await listConstraints('p1');
    expect(page.items[0].type).toBe('ASAP');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/constraints');

    fetchMock.mockResolvedValueOnce(jsonResponse(constraintFixture));
    await getConstraint('p1', 'k1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/constraints/k1');
  });

  it('listDependencies / getDependency : chemins et rejet d’un type hors contrat', async () => {
    const dependencyFixture = {
      id: 'd1',
      projectId: 'p1',
      predecessorId: 'w1',
      successorId: 'w2',
      type: 'FS',
      lag: 0,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([dependencyFixture])));
    const { listDependencies, getDependency } = await import('./client');

    const page = await listDependencies('p1');
    expect(page.items[0].type).toBe('FS');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/dependencies');

    fetchMock.mockResolvedValueOnce(jsonResponse(dependencyFixture));
    await getDependency('p1', 'd1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/dependencies/d1');

    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([{ ...dependencyFixture, type: 'XX' }])));
    await expect(listDependencies('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listBaselines et getBaseline appellent les chemins de baselines', async () => {
    const baselineFixture = {
      id: 'b1',
      projectId: 'p1',
      versionLabel: 'v1',
      referenceDate: '2026-01-01T00:00:00Z',
      authorUserId: 'u1',
      status: 'DRAFT',
      itemCount: 3,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([baselineFixture])));
    const { listBaselines, getBaseline } = await import('./client');

    const page = await listBaselines('p1');
    expect(page.items[0].itemCount).toBe(3);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/baselines');

    fetchMock.mockResolvedValueOnce(jsonResponse(baselineFixture));
    await getBaseline('p1', 'b1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/baselines/b1');
  });

  const resourceFixture = {
    id: 'r1',
    projectId: 'p1',
    type: 'HUMAN',
    name: 'Développeur',
    capacity: 1,
    availability: { mon: true },
    cost: 500,
    calendarId: 'c1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  it('listResources / getResource : chemins et rejet d’un type hors contrat', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([resourceFixture])));
    const { listResources, getResource } = await import('./client');

    const page = await listResources('p1');
    expect(page.items[0].type).toBe('HUMAN');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/resources');

    fetchMock.mockResolvedValueOnce(jsonResponse(resourceFixture));
    const resource = await getResource('p1', 'r1');
    expect(resource.name).toBe('Développeur');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/resources/r1');

    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([{ ...resourceFixture, type: 'ROBOT' }])));
    await expect(listResources('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listResourceAssignments / getResourceAssignment : chemins des affectations', async () => {
    const assignmentFixture = {
      id: 'a1',
      resourceId: 'r1',
      workItemId: 'w1',
      units: 0.5,
      periodStart: '2026-01-01T00:00:00Z',
      periodEnd: '2026-02-01T00:00:00Z',
      cost: 250,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([assignmentFixture])));
    const { listResourceAssignments, getResourceAssignment } = await import('./client');

    const page = await listResourceAssignments('p1', 'r1');
    expect(page.items[0].workItemId).toBe('w1');
    expect(fetchMock.mock.calls[0][0].pathname).toBe(
      '/api/v1/projects/p1/resources/r1/assignments',
    );

    fetchMock.mockResolvedValueOnce(jsonResponse(assignmentFixture));
    await getResourceAssignment('p1', 'r1', 'a1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe(
      '/api/v1/projects/p1/resources/r1/assignments/a1',
    );
  });

  it('listLoadConflicts renvoie une liste non paginée de conflits', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          resourceId: 'r1',
          resourceName: 'Développeur',
          periodStart: '2026-01-01T00:00:00Z',
          periodEnd: '2026-02-01T00:00:00Z',
          assignedUnits: 1.5,
          capacity: 1,
          overloaded: true,
          suggestions: ['Replanifier l’affectation'],
        },
      ]),
    );
    const { listLoadConflicts } = await import('./client');

    const conflicts = await listLoadConflicts('p1');

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].overloaded).toBe(true);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/resource-conflicts');
  });

  it('listLoadConflicts rejette une réponse non tableau', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ items: [] }));
    const { listLoadConflicts } = await import('./client');

    await expect(listLoadConflicts('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listOverloadExceptions / getOverloadException : chemins des exceptions de surcharge', async () => {
    const exceptionFixture = {
      id: 'x1',
      projectId: 'p1',
      resourceId: 'r1',
      periodStart: '2026-01-01T00:00:00Z',
      periodEnd: '2026-02-01T00:00:00Z',
      confirmedByUserId: 'u1',
      reason: 'Surcharge acceptée par le PM',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([exceptionFixture])));
    const { listOverloadExceptions, getOverloadException } = await import('./client');

    const page = await listOverloadExceptions('p1');
    expect(page.items[0].confirmedByUserId).toBe('u1');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/overload-exceptions');

    fetchMock.mockResolvedValueOnce(jsonResponse(exceptionFixture));
    await getOverloadException('p1', 'x1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/overload-exceptions/x1');
  });

  const budgetFixture = {
    id: 'b1',
    projectId: 'p1',
    type: 'INITIAL',
    currency: 'EUR',
    amount: 10000,
    periodStart: '2026-01-01',
    periodEnd: '2026-12-31',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  it('listBudgets / getBudget : chemins et rejet d’un type hors contrat', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([budgetFixture])));
    const { listBudgets, getBudget } = await import('./client');

    const page = await listBudgets('p1');
    expect(page.items[0].type).toBe('INITIAL');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/budgets');

    fetchMock.mockResolvedValueOnce(jsonResponse(budgetFixture));
    const budget = await getBudget('p1', 'b1');
    expect(budget.currency).toBe('EUR');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/budgets/b1');

    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([{ ...budgetFixture, type: 'OTHER' }])));
    await expect(listBudgets('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listCosts / getCost : chemins et rejet d’une catégorie hors contrat', async () => {
    const costFixture = {
      id: 'c1',
      projectId: 'p1',
      workItemId: 'w1',
      resourceId: null,
      category: 'LABOR',
      amount: 250,
      planned: false,
      recordDate: '2026-02-01',
      currency: 'EUR',
      source: 'manual',
      createdAt: '2026-02-01T00:00:00Z',
      updatedAt: '2026-02-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([costFixture])));
    const { listCosts, getCost } = await import('./client');

    const page = await listCosts('p1');
    expect(page.items[0].category).toBe('LABOR');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/costs');

    fetchMock.mockResolvedValueOnce(jsonResponse(costFixture));
    await getCost('p1', 'c1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/costs/c1');

    fetchMock.mockResolvedValueOnce(jsonResponse(pageOf([{ ...costFixture, category: 'X' }])));
    await expect(listCosts('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listBudgetVariances renvoie une liste non paginée et rejette une réponse non tableau', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          currency: 'EUR',
          budgetTotal: 10000,
          plannedCostTotal: 4000,
          actualCostTotal: 5500,
          variance: 4500,
        },
      ]),
    );
    const { listBudgetVariances } = await import('./client');

    const variances = await listBudgetVariances('p1');

    expect(variances).toHaveLength(1);
    expect(variances[0].variance).toBe(4500);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/budget-vs-actual');

    fetchMock.mockResolvedValue(jsonResponse({ items: [] }));
    await expect(listBudgetVariances('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listExecutionUpdates : chemin, filtre workItemId et statut nullable', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        pageOf([
          {
            id: 'e1',
            workItemId: 'w1',
            progress: 0.5,
            status: 'BLOCKED',
            actualStart: '2026-02-01T00:00:00Z',
            actualEnd: null,
            authorUserId: 'u1',
            createdAt: '2026-02-01T00:00:00Z',
          },
        ]),
      ),
    );
    const { listExecutionUpdates } = await import('./client');

    const page = await listExecutionUpdates('p1', { workItemId: 'w1', page: 0, size: 20 });

    expect(page.items[0].status).toBe('BLOCKED');
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.pathname).toBe('/api/v1/projects/p1/execution-updates');
    expect(url.searchParams.get('workItemId')).toBe('w1');

    fetchMock.mockResolvedValue(
      jsonResponse(pageOf([{ id: 'e2', workItemId: 'w1', status: null, createdAt: 'x' }])),
    );
    const nullable = await listExecutionUpdates('p1');
    expect(nullable.items[0].status).toBeNull();
  });

  it('listProgress valide la présence de hasChildren', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          workItemId: 'w1',
          name: 'Tâche',
          parentId: null,
          ownProgress: 0.3,
          progress: 0.3,
          status: 'IN_PROGRESS',
          hasChildren: false,
        },
      ]),
    );
    const { listProgress } = await import('./client');

    const progress = await listProgress('p1');
    expect(progress[0].hasChildren).toBe(false);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/progress');

    fetchMock.mockResolvedValue(jsonResponse([{ workItemId: 'w1', name: 'Tâche' }]));
    await expect(listProgress('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listExecutionVariances renvoie les écarts en jours', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse([
        {
          workItemId: 'w1',
          workItemName: 'Tâche',
          plannedStart: '2026-01-01T00:00:00Z',
          plannedEnd: '2026-02-01T00:00:00Z',
          actualStart: '2026-01-03T00:00:00Z',
          actualEnd: null,
          startVarianceDays: 2,
          endVarianceDays: null,
          durationVarianceDays: null,
          status: 'IN_PROGRESS',
          progress: 0.4,
        },
      ]),
    );
    const { listExecutionVariances } = await import('./client');

    const variances = await listExecutionVariances('p1');
    expect(variances[0].startVarianceDays).toBe(2);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/variances');
  });

  it('getProjectDashboard appelle /reports', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        projectId: 'p1',
        totalWorkItems: 3,
        workItemsByStatus: { TODO: 1, DONE: 2 },
        overallProgress: 0.66,
        completedWorkItems: 2,
        startedWorkItems: 3,
        lateWorkItems: 0,
        budget: [{ currency: 'EUR', budgetTotal: 10000, actualCostTotal: 5500, variance: 4500 }],
      }),
    );
    const { getProjectDashboard } = await import('./client');

    const dashboard = await getProjectDashboard('p1');
    expect(dashboard.workItemsByStatus.DONE).toBe(2);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/reports');
  });

  it('getScheduleView passe les filtres et valide les lignes', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        projectId: 'p1',
        totalRows: 1,
        rows: [
          {
            workItemId: 'w1',
            name: 'Tâche',
            type: 'TASK',
            status: 'TODO',
            parentId: null,
            plannedStart: null,
            plannedEnd: null,
            actualStart: null,
            actualEnd: null,
            progress: null,
            endVarianceDays: null,
          },
        ],
      }),
    );
    const { getScheduleView } = await import('./client');

    const view = await getScheduleView('p1', { status: 'TODO', type: 'TASK' });

    expect(view.rows[0].type).toBe('TASK');
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.pathname).toBe('/api/v1/projects/p1/reports/schedule');
    expect(url.searchParams.get('status')).toBe('TODO');
    expect(url.searchParams.get('type')).toBe('TASK');

    fetchMock.mockResolvedValue(
      jsonResponse({ projectId: 'p1', totalRows: 1, rows: [{ workItemId: 'w1', name: 'x' }] }),
    );
    await expect(getScheduleView('p1')).rejects.toThrow(/PM invalide/);
  });

  it('listAuditRecords : chemin et rejet d’une action hors contrat', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        pageOf([
          {
            id: 'a1',
            actorUserId: 'u1',
            action: 'CREATE',
            resourceType: 'Project',
            resourceId: 'p1',
            organizationId: 'o1',
            projectId: 'p1',
            correlationId: 'corr-1',
            changeSummary: { name: 'Aspen' },
            occurredAt: '2026-01-01T00:00:00Z',
          },
        ]),
      ),
    );
    const { listAuditRecords } = await import('./client');

    const page = await listAuditRecords('p1');
    expect(page.items[0].action).toBe('CREATE');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/audit');

    fetchMock.mockResolvedValue(jsonResponse(pageOf([{ id: 'a2', action: 'NOPE' }])));
    await expect(listAuditRecords('p1')).rejects.toThrow(/PM invalide/);
  });

  // --- Mutations (OpenAPI confirmé) ---

  it('createProject envoie un POST /projects avec le corps et valide la réponse', async () => {
    fetchMock.mockResolvedValue(jsonResponse(projectFixture, 201));
    const { createProject } = await import('./client');

    const project = await createProject({ organizationId: 'o1', name: 'Refonte ASPEN' });

    expect(project.id).toBe('p1');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      organizationId: 'o1',
      name: 'Refonte ASPEN',
    });
  });

  it('archiveProject et restoreProject appellent les sous-chemins dédiés', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(projectFixture)));
    const { archiveProject, restoreProject } = await import('./client');

    await archiveProject('p1');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/archive');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');

    await restoreProject('p1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/restore');
  });

  it('deleteProject appelle DELETE /projects/{id} et accepte un 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const { deleteProject } = await import('./client');

    await expect(deleteProject('p1')).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects/p1');
    expect(init.method).toBe('DELETE');
  });

  it('addProjectMember / removeProjectMember ciblent /members', async () => {
    const memberFixture = {
      id: 'pm1',
      projectId: 'p1',
      userId: 'u2',
      role: 'MANAGER',
      status: 'ACTIVE',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    fetchMock.mockResolvedValueOnce(jsonResponse(memberFixture, 201));
    const { addProjectMember, removeProjectMember } = await import('./client');

    const member = await addProjectMember('p1', { userId: 'u2', role: 'MANAGER' });
    expect(member.role).toBe('MANAGER');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/members');

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await removeProjectMember('p1', 'pm1');
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/members/pm1');
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE');
  });

  it('createWorkItem et moveWorkItem envoient les bons verbes et chemins', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse(workItemFixture, 201)));
    const { createWorkItem, moveWorkItem } = await import('./client');

    await createWorkItem('p1', { type: 'TASK', name: 'Conception' });
    let [url, init] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/projects/p1/work-items');
    expect(init.method).toBe('POST');

    await moveWorkItem('p1', 'w1', { parentId: 'w0', position: 2 });
    [url, init] = fetchMock.mock.calls[1];
    expect(url.pathname).toBe('/api/v1/projects/p1/work-items/w1/move');
    expect(JSON.parse(init.body as string)).toEqual({ parentId: 'w0', position: 2 });
  });

  it('createDependency valide le type FS et envoie predecessorId/successorId', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          id: 'd1',
          projectId: 'p1',
          predecessorId: 'w1',
          successorId: 'w2',
          type: 'FS',
          lag: 0,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
        201,
      ),
    );
    const { createDependency } = await import('./client');

    const dep = await createDependency('p1', {
      predecessorId: 'w1',
      successorId: 'w2',
      type: 'FS',
    });
    expect(dep.type).toBe('FS');
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body as string)).toMatchObject({
      predecessorId: 'w1',
      successorId: 'w2',
      type: 'FS',
    });
  });

  it('recalculateScheduling appelle POST /scheduling/recalculate', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        projectId: 'p1',
        calculatedAt: '2026-01-01T00:00:00Z',
        updatedActivities: 4,
        criticalPath: ['w1'],
        warnings: [],
      }),
    );
    const { recalculateScheduling } = await import('./client');

    const result = await recalculateScheduling('p1');
    expect(result.updatedActivities).toBe(4);
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/scheduling/recalculate');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('approveBaseline appelle POST /baselines/{id}/approve', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 'b1',
        projectId: 'p1',
        versionLabel: 'v1',
        referenceDate: '2026-01-01T00:00:00Z',
        authorUserId: 'u1',
        status: 'APPROVED',
        itemCount: 3,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      }),
    );
    const { approveBaseline } = await import('./client');

    const baseline = await approveBaseline('p1', 'b1');
    expect(baseline.status).toBe('APPROVED');
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/baselines/b1/approve');
  });

  it('createExecutionUpdate envoie le statut et le progrès', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          id: 'e1',
          workItemId: 'w1',
          progress: 0.5,
          status: 'IN_PROGRESS',
          actualStart: '2026-02-01T00:00:00Z',
          actualEnd: null,
          authorUserId: 'u1',
          createdAt: '2026-02-01T00:00:00Z',
        },
        201,
      ),
    );
    const { createExecutionUpdate } = await import('./client');

    await createExecutionUpdate('p1', {
      workItemId: 'w1',
      progress: 0.5,
      status: 'IN_PROGRESS',
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(init.body as string)).toMatchObject({
      workItemId: 'w1',
      progress: 0.5,
      status: 'IN_PROGRESS',
    });
  });

  it('createBudget et createCost ciblent les collections finances', async () => {
    fetchMock.mockResolvedValue(jsonResponse(budgetFixture, 201));
    const { createBudget } = await import('./client');
    await createBudget('p1', { type: 'INITIAL', currency: 'EUR', amount: 10000 });
    expect(fetchMock.mock.calls[0][0].pathname).toBe('/api/v1/projects/p1/budgets');

    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          id: 'c1',
          projectId: 'p1',
          workItemId: 'w1',
          resourceId: null,
          category: 'LABOR',
          amount: 250,
          planned: false,
          recordDate: '2026-02-01',
          currency: 'EUR',
          source: 'manual',
          createdAt: '2026-02-01T00:00:00Z',
          updatedAt: '2026-02-01T00:00:00Z',
        },
        201,
      ),
    );
    const { createCost } = await import('./client');
    await createCost('p1', {
      workItemId: 'w1',
      category: 'LABOR',
      amount: 250,
      planned: false,
      recordDate: '2026-02-01',
      currency: 'EUR',
    });
    expect(fetchMock.mock.calls[1][0].pathname).toBe('/api/v1/projects/p1/costs');
  });

  it('acceptOrganizationInvitation appelle le sous-chemin /accept', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 'i1',
        organizationId: 'o1',
        inviteeUserId: 'u2',
        inviteeEmail: 'x@aspen.dev',
        invitedByUserId: 'u1',
        status: 'ACCEPTED',
        expiresAt: '2026-02-01T00:00:00Z',
        createdAt: '2026-01-01T00:00:00Z',
      }),
    );
    const { acceptOrganizationInvitation } = await import('./client');

    const invitation = await acceptOrganizationInvitation('o1', 'i1');
    expect(invitation.status).toBe('ACCEPTED');
    expect(fetchMock.mock.calls[0][0].pathname).toBe(
      '/api/v1/organizations/o1/invitations/i1/accept',
    );
  });

  it('exportProjectReport renvoie un Blob et transmet format/share', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), {
        status: 200,
        headers: { 'content-type': 'application/pdf' },
      }),
    );
    const { exportProjectReport } = await import('./client');

    const blob = await exportProjectReport('p1', { format: 'pdf', share: true });

    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBe(4);
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.pathname).toBe('/api/v1/projects/p1/reports/export');
    expect(url.searchParams.get('format')).toBe('pdf');
    expect(url.searchParams.get('share')).toBe('true');
  });
});
