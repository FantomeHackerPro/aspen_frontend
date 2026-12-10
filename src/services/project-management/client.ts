import { serviceEndpoints } from 'services/env';
import {
  type HttpClient,
  type Page,
  type RawPage,
  type RequestOptions,
  createHttpClient,
  normalizePage,
} from 'services/http';

const baseUrl = serviceEndpoints.projectManagement;

export const projectManagementConfigured = Boolean(baseUrl);

// Contrat confirmé avec les contrôleurs `fr.ece.project_management_service.*.controllers.api`
// (préfixe `/api/v1`, pagination `PageResponse{content,page,size,totalElements,totalPages,first,last}`,
// erreurs `{code,message,correlationId,timestamp,path,details[]}`).
export const projectManagementClient: HttpClient | null = baseUrl
  ? createHttpClient(baseUrl)
  : null;

// Alias de type (et non `interface`) : un alias d'objet reçoit une signature d'index implicite,
// ce qui le rend assignable à `RequestOptions['params']` (contrairement à une interface).
export type ListQuery = {
  page?: number;
  size?: number;
  sort?: string;
};

// --- Organisations (PMS-ORG-001/002/003/004/005/006) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.OrganizationStatus`. */
export type OrganizationStatus = 'ACTIVE' | 'ARCHIVED';
const ORGANIZATION_STATUSES: readonly OrganizationStatus[] = ['ACTIVE', 'ARCHIVED'];

/** Enum aligné sur `fr.ece.project_management_service.enums.MembershipStatus`. */
export type MembershipStatus = 'ACTIVE' | 'SUSPENDED' | 'REMOVED';
const MEMBERSHIP_STATUSES: readonly MembershipStatus[] = ['ACTIVE', 'SUSPENDED', 'REMOVED'];

/** Enum aligné sur `fr.ece.project_management_service.enums.InvitationStatus`. */
export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
const INVITATION_STATUSES: readonly InvitationStatus[] = [
  'PENDING',
  'ACCEPTED',
  'DECLINED',
  'EXPIRED',
];

/** DTO aligné sur `OrganizationResponse`. */
export interface Organization {
  id: string;
  name: string;
  description?: string | null;
  status: OrganizationStatus;
  ownerUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `OrganizationMembershipResponse`. */
export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  status: MembershipStatus;
  joinedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `OrganizationInvitationResponse`. */
export interface OrganizationInvitation {
  id: string;
  organizationId: string;
  inviteeUserId?: string | null;
  inviteeEmail: string;
  invitedByUserId: string;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
}

/** DTO aligné sur `OrganizationPermissionResponse`. */
export interface OrganizationPermission {
  id: string;
  organizationId: string;
  adminUserId: string;
  permissionCode: string;
  grantedByUserId: string;
  createdAt: string;
}

// Validation à la frontière (SEC-30, BP-08) : rejette une réponse hors contrat plutôt que
// de propager des champs non typés vers l'UI. Seuls les champs d'identité et les enums sont
// exigés (les DTO PM portent des champs légitimement nuls selon le statut).
function asRecord(data: unknown, label: string): Record<string, unknown> {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Réponse PM invalide (${label}) : corps non exploitable`);
  }
  return data as Record<string, unknown>;
}

function requireString(record: Record<string, unknown>, field: string, label: string): string {
  const value = record[field];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Réponse PM invalide (${label}) : champ « ${field} » manquant`);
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
    throw new Error(`Réponse PM invalide (${label}) : « ${field} » hors contrat`);
  }
  return value as T;
}

function parseOrganization(data: unknown): Organization {
  const record = asRecord(data, 'organization');
  requireString(record, 'id', 'organization');
  requireString(record, 'name', 'organization');
  requireEnum(record, 'status', ORGANIZATION_STATUSES, 'organization');
  return data as Organization;
}

function parseOrganizationMembership(data: unknown): OrganizationMembership {
  const record = asRecord(data, 'membership');
  requireString(record, 'id', 'membership');
  requireString(record, 'organizationId', 'membership');
  requireString(record, 'userId', 'membership');
  requireEnum(record, 'status', MEMBERSHIP_STATUSES, 'membership');
  return data as OrganizationMembership;
}

function parseOrganizationInvitation(data: unknown): OrganizationInvitation {
  const record = asRecord(data, 'invitation');
  requireString(record, 'id', 'invitation');
  requireString(record, 'organizationId', 'invitation');
  requireEnum(record, 'status', INVITATION_STATUSES, 'invitation');
  return data as OrganizationInvitation;
}

function parseOrganizationPermission(data: unknown): OrganizationPermission {
  const record = asRecord(data, 'permission');
  requireString(record, 'id', 'permission');
  requireString(record, 'organizationId', 'permission');
  requireString(record, 'permissionCode', 'permission');
  return data as OrganizationPermission;
}

async function fetchPage<T>(
  path: string,
  params: RequestOptions['params'],
  parse: (item: unknown) => T,
): Promise<Page<T>> {
  const raw = await projectManagementClient!.get<unknown>(path, { params });
  const page = normalizePage<unknown>(raw as RawPage<unknown>);
  return { ...page, items: page.items.map(parse) };
}

export const listOrganizations = (query: ListQuery = {}): Promise<Page<Organization>> =>
  fetchPage('/api/v1/organizations', query, parseOrganization);

export const getOrganization = async (organizationId: string): Promise<Organization> =>
  parseOrganization(
    await projectManagementClient!.get<unknown>(`/api/v1/organizations/${organizationId}`),
  );

export const listOrganizationMembers = (
  organizationId: string,
  query: ListQuery = {},
): Promise<Page<OrganizationMembership>> =>
  fetchPage(`/api/v1/organizations/${organizationId}/members`, query, parseOrganizationMembership);

export const listOrganizationInvitations = (
  organizationId: string,
  query: ListQuery = {},
): Promise<Page<OrganizationInvitation>> =>
  fetchPage(
    `/api/v1/organizations/${organizationId}/invitations`,
    query,
    parseOrganizationInvitation,
  );

export const listOrganizationPermissions = (
  organizationId: string,
  query: ListQuery = {},
): Promise<Page<OrganizationPermission>> =>
  fetchPage(
    `/api/v1/organizations/${organizationId}/permissions`,
    query,
    parseOrganizationPermission,
  );
