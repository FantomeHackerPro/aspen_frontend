import { ApiError } from 'services/http';
import { setAccessTokenProvider } from 'services/http/token';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_SECURITY_API_BASE_URL', 'https://security.example.com');

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const roleFixture = {
  id: 'r1',
  code: 'PROJECT_MANAGER',
  name: 'Chef de projet',
  description: null,
  state: 'ACTIVE',
  version: 0,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('security client', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    setAccessTokenProvider(() => Promise.resolve('sec-token'));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('est configuré quand VITE_SECURITY_API_BASE_URL est définie', async () => {
    const mod = await import('./client');
    expect(mod.securityConfigured).toBe(true);
    expect(mod.securityClient).not.toBeNull();
  });

  it('listRoles appelle /api/v1/roles avec Bearer et les paramètres de page', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ content: [roleFixture], page: 0, size: 20, totalElements: 1, totalPages: 1 }),
    );
    const { listRoles } = await import('./client');

    const page = await listRoles({ page: 0, size: 20, state: 'ACTIVE' });

    expect(page.items).toEqual([roleFixture]);
    expect(page.totalElements).toBe(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/roles');
    expect(url.searchParams.get('state')).toBe('ACTIVE');
    expect(url.searchParams.get('size')).toBe('20');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sec-token');
  });

  it('listRoles rejette un élément hors contrat', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        content: [{ id: 'r1', code: 'X' }],
        page: 0,
        size: 20,
        totalElements: 1,
        totalPages: 1,
      }),
    );
    const { listRoles } = await import('./client');

    await expect(listRoles()).rejects.toThrow(/Security invalide/);
  });

  it('getRolePermissions appelle /api/v1/roles/{id}/permissions', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ roleId: 'r1', permissionCodes: ['project.read', 'project.write'] }),
    );
    const { getRolePermissions } = await import('./client');

    const result = await getRolePermissions('r1');

    expect(result.permissionCodes).toEqual(['project.read', 'project.write']);
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/roles/r1/permissions');
  });

  it('getEffectiveRights transmet subjectId/scopeType et valide la réponse', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        subjectId: 'u1',
        scopeType: 'PLATFORM',
        scopeId: null,
        roleCodes: ['ADMIN'],
        permissionCodes: ['security.role.read'],
      }),
    );
    const { getEffectiveRights } = await import('./client');

    const rights = await getEffectiveRights({ subjectId: 'u1', scopeType: 'PLATFORM' });

    expect(rights.permissionCodes).toEqual(['security.role.read']);
    const [url] = fetchMock.mock.calls[0];
    expect(url.pathname).toBe('/api/v1/assignments/effective-rights');
    expect(url.searchParams.get('subjectId')).toBe('u1');
    expect(url.searchParams.get('scopeType')).toBe('PLATFORM');
  });

  it('getEffectiveRights rejette une réponse hors contrat', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ subjectId: 'u1', scopeType: 'UNKNOWN' }));
    const { getEffectiveRights } = await import('./client');

    await expect(getEffectiveRights({ subjectId: 'u1', scopeType: 'PLATFORM' })).rejects.toThrow(
      /Security invalide/,
    );
  });

  it('propage ApiError sur 403 (droits insuffisants)', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ code: 'FORBIDDEN', message: 'forbidden' }, 403));
    const { getAssignment } = await import('./client');

    await expect(getAssignment('a1')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
    });
    expect(ApiError).toBeDefined();
  });
});
