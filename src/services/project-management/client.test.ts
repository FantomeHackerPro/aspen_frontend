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
});
