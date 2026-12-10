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
});
