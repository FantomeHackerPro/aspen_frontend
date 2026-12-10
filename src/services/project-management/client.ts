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

function requireNumber(record: Record<string, unknown>, field: string, label: string): number {
  const value = record[field];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`Réponse PM invalide (${label}) : champ « ${field} » manquant`);
  }
  return value;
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

// --- Projets (PMS-PRJ-001..006) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.ProjectStatus` (valeurs provisoires OQ-005). */
export type ProjectStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
const PROJECT_STATUSES: readonly ProjectStatus[] = ['DRAFT', 'ACTIVE', 'ARCHIVED'];

/** DTO aligné sur `ProjectResponse`. */
export interface Project {
  id: string;
  organizationId: string;
  creatorUserId: string;
  name: string;
  description?: string | null;
  status: ProjectStatus;
  startDate?: string | null;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `ProjectMembershipResponse` (le `role` est une chaîne libre côté backend). */
export interface ProjectMembership {
  id: string;
  projectId: string;
  userId: string;
  role: string;
  status: MembershipStatus;
  createdAt: string;
  updatedAt: string;
}

function parseProject(data: unknown): Project {
  const record = asRecord(data, 'project');
  requireString(record, 'id', 'project');
  requireString(record, 'organizationId', 'project');
  requireString(record, 'name', 'project');
  requireEnum(record, 'status', PROJECT_STATUSES, 'project');
  return data as Project;
}

function parseProjectMembership(data: unknown): ProjectMembership {
  const record = asRecord(data, 'projectMembership');
  requireString(record, 'id', 'projectMembership');
  requireString(record, 'projectId', 'projectMembership');
  requireString(record, 'userId', 'projectMembership');
  requireEnum(record, 'status', MEMBERSHIP_STATUSES, 'projectMembership');
  return data as ProjectMembership;
}

export const listProjects = (query: ListQuery = {}): Promise<Page<Project>> =>
  fetchPage('/api/v1/projects', query, parseProject);

export const getProject = async (projectId: string): Promise<Project> =>
  parseProject(await projectManagementClient!.get<unknown>(`/api/v1/projects/${projectId}`));

export const listProjectMembers = (
  projectId: string,
  query: ListQuery = {},
): Promise<Page<ProjectMembership>> =>
  fetchPage(`/api/v1/projects/${projectId}/members`, query, parseProjectMembership);

// --- Structure de découpage (WBS) — PMS-WBS-001..005 ---
/** Enum aligné sur `fr.ece.project_management_service.enums.WorkItemType` (valeurs provisoires OQ-005). */
export type WorkItemType = 'TASK' | 'SUBTASK' | 'MILESTONE';
const WORK_ITEM_TYPES: readonly WorkItemType[] = ['TASK', 'SUBTASK', 'MILESTONE'];

/** Enum aligné sur `fr.ece.project_management_service.enums.WorkItemStatus` (valeurs provisoires OQ-005). */
export type WorkItemStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
const WORK_ITEM_STATUSES: readonly WorkItemStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];

/** DTO aligné sur `WorkItemResponse`. */
export interface WorkItem {
  id: string;
  projectId: string;
  parentId?: string | null;
  type: WorkItemType;
  name: string;
  description?: string | null;
  duration?: number | null;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  status: WorkItemStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `MilestoneResponse`. */
export interface Milestone {
  id: string;
  projectId: string;
  workItemId?: string | null;
  name: string;
  date?: string | null;
  createdAt: string;
  updatedAt: string;
}

function parseWorkItem(data: unknown): WorkItem {
  const record = asRecord(data, 'workItem');
  requireString(record, 'id', 'workItem');
  requireString(record, 'projectId', 'workItem');
  requireString(record, 'name', 'workItem');
  requireEnum(record, 'type', WORK_ITEM_TYPES, 'workItem');
  requireEnum(record, 'status', WORK_ITEM_STATUSES, 'workItem');
  requireNumber(record, 'sortOrder', 'workItem');
  return data as WorkItem;
}

function parseMilestone(data: unknown): Milestone {
  const record = asRecord(data, 'milestone');
  requireString(record, 'id', 'milestone');
  requireString(record, 'projectId', 'milestone');
  requireString(record, 'name', 'milestone');
  return data as Milestone;
}

export const listWorkItems = (projectId: string, query: ListQuery = {}): Promise<Page<WorkItem>> =>
  fetchPage(`/api/v1/projects/${projectId}/work-items`, query, parseWorkItem);

export const getWorkItem = async (projectId: string, workItemId: string): Promise<WorkItem> =>
  parseWorkItem(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/work-items/${workItemId}`,
    ),
  );

export const listMilestones = (
  projectId: string,
  query: ListQuery = {},
): Promise<Page<Milestone>> =>
  fetchPage(`/api/v1/projects/${projectId}/milestones`, query, parseMilestone);

export const getMilestone = async (projectId: string, milestoneId: string): Promise<Milestone> =>
  parseMilestone(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/milestones/${milestoneId}`,
    ),
  );

// --- Planification — PMS-PLAN-002..010 (lecture seule) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.CalendarScope` (valeurs fixées PRD). */
export type CalendarScope = 'PROJECT' | 'TEAM' | 'RESOURCE';
const CALENDAR_SCOPES: readonly CalendarScope[] = ['PROJECT', 'TEAM', 'RESOURCE'];

/** Enum aligné sur `...enums.ConstraintType` (valeurs provisoires OQ-006). */
export type ConstraintType =
  | 'ASAP'
  | 'ALAP'
  | 'START_NO_EARLIER_THAN'
  | 'START_NO_LATER_THAN'
  | 'FINISH_NO_EARLIER_THAN'
  | 'FINISH_NO_LATER_THAN';
const CONSTRAINT_TYPES: readonly ConstraintType[] = [
  'ASAP',
  'ALAP',
  'START_NO_EARLIER_THAN',
  'START_NO_LATER_THAN',
  'FINISH_NO_EARLIER_THAN',
  'FINISH_NO_LATER_THAN',
];

/** Enum aligné sur `...enums.DependencyType` (valeurs fixées PRD). */
export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF';
const DEPENDENCY_TYPES: readonly DependencyType[] = ['FS', 'SS', 'FF', 'SF'];

/** Enum aligné sur `...enums.BaselineStatus` (valeurs provisoires OQ-005). */
export type BaselineStatus = 'DRAFT' | 'APPROVED';
const BASELINE_STATUSES: readonly BaselineStatus[] = ['DRAFT', 'APPROVED'];

/** DTO aligné sur `CalendarResponse` (`workingRules` est une carte libre côté backend). */
export interface Calendar {
  id: string;
  projectId: string;
  scope: CalendarScope;
  scopeRefId?: string | null;
  timezone: string;
  workingRules?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `CalendarExceptionResponse`. */
export interface CalendarException {
  id: string;
  calendarId: string;
  periodStart: string;
  periodEnd: string;
  type: string;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `ConstraintResponse` (`parameters` est une carte libre côté backend). */
export interface Constraint {
  id: string;
  projectId: string;
  workItemId: string;
  type: ConstraintType;
  constraintDate?: string | null;
  parameters?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `DependencyResponse`. */
export interface Dependency {
  id: string;
  projectId: string;
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  lag?: number | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `BaselineResponse`. */
export interface Baseline {
  id: string;
  projectId: string;
  versionLabel: string;
  referenceDate: string;
  authorUserId: string;
  status: BaselineStatus;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

function parseCalendar(data: unknown): Calendar {
  const record = asRecord(data, 'calendar');
  requireString(record, 'id', 'calendar');
  requireString(record, 'projectId', 'calendar');
  requireEnum(record, 'scope', CALENDAR_SCOPES, 'calendar');
  requireString(record, 'timezone', 'calendar');
  return data as Calendar;
}

function parseCalendarException(data: unknown): CalendarException {
  const record = asRecord(data, 'calendarException');
  requireString(record, 'id', 'calendarException');
  requireString(record, 'calendarId', 'calendarException');
  requireString(record, 'type', 'calendarException');
  return data as CalendarException;
}

function parseConstraint(data: unknown): Constraint {
  const record = asRecord(data, 'constraint');
  requireString(record, 'id', 'constraint');
  requireString(record, 'projectId', 'constraint');
  requireString(record, 'workItemId', 'constraint');
  requireEnum(record, 'type', CONSTRAINT_TYPES, 'constraint');
  return data as Constraint;
}

function parseDependency(data: unknown): Dependency {
  const record = asRecord(data, 'dependency');
  requireString(record, 'id', 'dependency');
  requireString(record, 'projectId', 'dependency');
  requireString(record, 'predecessorId', 'dependency');
  requireString(record, 'successorId', 'dependency');
  requireEnum(record, 'type', DEPENDENCY_TYPES, 'dependency');
  return data as Dependency;
}

function parseBaseline(data: unknown): Baseline {
  const record = asRecord(data, 'baseline');
  requireString(record, 'id', 'baseline');
  requireString(record, 'projectId', 'baseline');
  requireString(record, 'versionLabel', 'baseline');
  requireEnum(record, 'status', BASELINE_STATUSES, 'baseline');
  requireNumber(record, 'itemCount', 'baseline');
  return data as Baseline;
}

export const listCalendars = (projectId: string, query: ListQuery = {}): Promise<Page<Calendar>> =>
  fetchPage(`/api/v1/projects/${projectId}/calendars`, query, parseCalendar);

export const getCalendar = async (projectId: string, calendarId: string): Promise<Calendar> =>
  parseCalendar(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/calendars/${calendarId}`,
    ),
  );

export const listCalendarExceptions = (
  projectId: string,
  calendarId: string,
  query: ListQuery = {},
): Promise<Page<CalendarException>> =>
  fetchPage(
    `/api/v1/projects/${projectId}/calendars/${calendarId}/exceptions`,
    query,
    parseCalendarException,
  );

export const listConstraints = (
  projectId: string,
  query: ListQuery = {},
): Promise<Page<Constraint>> =>
  fetchPage(`/api/v1/projects/${projectId}/constraints`, query, parseConstraint);

export const getConstraint = async (projectId: string, constraintId: string): Promise<Constraint> =>
  parseConstraint(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/constraints/${constraintId}`,
    ),
  );

export const listDependencies = (
  projectId: string,
  query: ListQuery = {},
): Promise<Page<Dependency>> =>
  fetchPage(`/api/v1/projects/${projectId}/dependencies`, query, parseDependency);

export const getDependency = async (projectId: string, dependencyId: string): Promise<Dependency> =>
  parseDependency(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/dependencies/${dependencyId}`,
    ),
  );

export const listBaselines = (projectId: string, query: ListQuery = {}): Promise<Page<Baseline>> =>
  fetchPage(`/api/v1/projects/${projectId}/baselines`, query, parseBaseline);

export const getBaseline = async (projectId: string, baselineId: string): Promise<Baseline> =>
  parseBaseline(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/baselines/${baselineId}`,
    ),
  );
