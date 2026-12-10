import { serviceEndpoints } from 'services/env';
import {
  type HttpClient,
  type Page,
  type RawPage,
  type RequestOptions,
  createHttpClient,
  normalizePage,
} from 'services/http';

const baseUrl = serviceEndpoints.security;

export const securityConfigured = Boolean(baseUrl);

// Contrat confirmé avec les contrôleurs `fr.ece.security_service.*.controllers.api`
// (préfixe `/api/v1`, erreurs `{timestamp,status,code,message,path,traceId}`).
export const securityClient: HttpClient | null = baseUrl ? createHttpClient(baseUrl) : null;

/** Enum aligné sur `fr.ece.security_service.enums.ScopeType`. */
export type ScopeType = 'PLATFORM' | 'ORGANIZATION' | 'PROJECT';
const SCOPE_TYPES: readonly ScopeType[] = ['PLATFORM', 'ORGANIZATION', 'PROJECT'];

/** États alignés sur `RoleState` / `PermissionState` / `AssignmentState` (tous `{ACTIVE,INACTIVE}`). */
export type LifecycleState = 'ACTIVE' | 'INACTIVE';
const LIFECYCLE_STATES: readonly LifecycleState[] = ['ACTIVE', 'INACTIVE'];

/** Enum aligné sur `fr.ece.security_service.permission.entities.PermissionCriticality`. */
export type PermissionCriticality = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
const CRITICALITIES: readonly PermissionCriticality[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

/** DTO aligné sur `RoleResponse` (SEC-F-001). */
export interface Role {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  state: LifecycleState;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `PermissionResponse` (SEC-F-002). */
export interface Permission {
  id: string;
  code: string;
  domain: string;
  action: string;
  resource: string;
  description?: string | null;
  criticality: PermissionCriticality;
  ownerOnly: boolean;
  state: LifecycleState;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `AssignmentResponse` (SEC-F-004). */
export interface Assignment {
  id: string;
  subjectId: string;
  roleCode: string;
  scopeType: ScopeType;
  scopeId?: string | null;
  state: LifecycleState;
  validFrom?: string | null;
  validUntil?: string | null;
  grantedBy?: string | null;
  grantedAt?: string | null;
  version?: number;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `RolePermissionsResponse` (SEC-F-003). */
export interface RolePermissions {
  roleId: string;
  permissionCodes: string[];
}

/** DTO aligné sur `SubjectEffectiveRightsResponse` (SEC-F-013). */
export interface SubjectEffectiveRights {
  subjectId: string;
  scopeType: ScopeType;
  scopeId?: string | null;
  roleCodes: string[];
  permissionCodes: string[];
}

// Validation à la frontière (SEC-30, BP-08) : rejette une réponse hors contrat
// plutôt que de propager des champs non typés vers l'UI.
function asRecord(data: unknown, label: string): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Réponse Security invalide (${label}) : corps non exploitable`);
  }
  return data as Record<string, unknown>;
}

function requireString(record: Record<string, unknown>, field: string, label: string): string {
  const value = record[field];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Réponse Security invalide (${label}) : champ « ${field} » manquant`);
  }
  return value;
}

function requireEnum<T extends string>(
  record: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
  label: string,
): T {
  const value = record[field];
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new Error(`Réponse Security invalide (${label}) : « ${field} » hors contrat`);
  }
  return value as T;
}

function requireStringArray(
  record: Record<string, unknown>,
  field: string,
  label: string,
): string[] {
  const value = record[field];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new Error(`Réponse Security invalide (${label}) : « ${field} » hors contrat`);
  }
  return value as string[];
}

function parseRole(data: unknown): Role {
  const record = asRecord(data, 'role');
  requireString(record, 'id', 'role');
  requireString(record, 'code', 'role');
  requireEnum(record, 'state', LIFECYCLE_STATES, 'role');
  return data as Role;
}

function parsePermission(data: unknown): Permission {
  const record = asRecord(data, 'permission');
  requireString(record, 'id', 'permission');
  requireString(record, 'code', 'permission');
  requireEnum(record, 'criticality', CRITICALITIES, 'permission');
  requireEnum(record, 'state', LIFECYCLE_STATES, 'permission');
  return data as Permission;
}

function parseAssignment(data: unknown): Assignment {
  const record = asRecord(data, 'assignment');
  requireString(record, 'id', 'assignment');
  requireString(record, 'subjectId', 'assignment');
  requireEnum(record, 'scopeType', SCOPE_TYPES, 'assignment');
  requireEnum(record, 'state', LIFECYCLE_STATES, 'assignment');
  return data as Assignment;
}

function parseRolePermissions(data: unknown): RolePermissions {
  const record = asRecord(data, 'rolePermissions');
  requireString(record, 'roleId', 'rolePermissions');
  requireStringArray(record, 'permissionCodes', 'rolePermissions');
  return data as RolePermissions;
}

function parseSubjectEffectiveRights(data: unknown): SubjectEffectiveRights {
  const record = asRecord(data, 'effectiveRights');
  requireString(record, 'subjectId', 'effectiveRights');
  requireEnum(record, 'scopeType', SCOPE_TYPES, 'effectiveRights');
  requireStringArray(record, 'roleCodes', 'effectiveRights');
  requireStringArray(record, 'permissionCodes', 'effectiveRights');
  return data as SubjectEffectiveRights;
}

async function fetchPage<T>(
  path: string,
  params: RequestOptions['params'],
  parse: (item: unknown) => T,
): Promise<Page<T>> {
  const raw = await securityClient!.get<unknown>(path, { params });
  const page = normalizePage<unknown>(raw as RawPage<unknown>);
  return { ...page, items: page.items.map(parse) };
}

// --- Rôles (SEC-F-001) ---
export const listRoles = (
  query: {
    page?: number;
    size?: number;
    state?: LifecycleState;
  } = {},
): Promise<Page<Role>> => fetchPage('/api/v1/roles', query, parseRole);

export const getRole = async (roleId: string): Promise<Role> =>
  parseRole(await securityClient!.get<unknown>(`/api/v1/roles/${roleId}`));

export const getRolePermissions = async (roleId: string): Promise<RolePermissions> =>
  parseRolePermissions(await securityClient!.get<unknown>(`/api/v1/roles/${roleId}/permissions`));

// --- Catalogue de permissions (SEC-F-002) ---
export const listPermissions = (
  query: {
    page?: number;
    size?: number;
    domain?: string;
    state?: LifecycleState;
  } = {},
): Promise<Page<Permission>> => fetchPage('/api/v1/permissions', query, parsePermission);

export const getPermission = async (permissionId: string): Promise<Permission> =>
  parsePermission(await securityClient!.get<unknown>(`/api/v1/permissions/${permissionId}`));

// --- Affectations de rôles (SEC-F-004 / SEC-F-005 / SEC-F-013) ---
export const listAssignments = (
  query: {
    page?: number;
    size?: number;
    subjectId?: string;
    scopeType?: ScopeType;
    scopeId?: string;
    state?: LifecycleState;
  } = {},
): Promise<Page<Assignment>> => fetchPage('/api/v1/assignments', query, parseAssignment);

export const getAssignment = async (assignmentId: string): Promise<Assignment> =>
  parseAssignment(await securityClient!.get<unknown>(`/api/v1/assignments/${assignmentId}`));

/**
 * Droits effectifs d'un acteur dans une portée (SEC-F-013). Endpoint **administratif** : exige
 * l'autorité `security.assignment.read` et un `subjectId` explicite — un utilisateur standard
 * obtiendra un 403 (ce n'est pas un endpoint « self-service », voir OI-2).
 */
export const getEffectiveRights = async (query: {
  subjectId: string;
  scopeType: ScopeType;
  scopeId?: string;
}): Promise<SubjectEffectiveRights> =>
  parseSubjectEffectiveRights(
    await securityClient!.get<unknown>('/api/v1/assignments/effective-rights', { params: query }),
  );
