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
/** Enum aligné sur `fr.ece.project_management_service.enums.ProjectStatus`. */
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
/** Enum aligné sur `fr.ece.project_management_service.enums.WorkItemType`. */
export type WorkItemType = 'TASK' | 'SUBTASK' | 'MILESTONE';
const WORK_ITEM_TYPES: readonly WorkItemType[] = ['TASK', 'SUBTASK', 'MILESTONE'];

/** Enum aligné sur `fr.ece.project_management_service.enums.WorkItemStatus`. */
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

/** Enum aligné sur `...enums.ConstraintType`. */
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

/** Enum aligné sur `...enums.BaselineStatus`. */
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

// --- Ressources — PMS-RES-001..006 (lecture seule) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.ResourceType`. */
export type ResourceType = 'HUMAN' | 'EQUIPMENT' | 'MATERIAL';
const RESOURCE_TYPES: readonly ResourceType[] = ['HUMAN', 'EQUIPMENT', 'MATERIAL'];

/** DTO aligné sur `ResourceResponse` (`availability` est une carte libre côté backend). */
export interface Resource {
  id: string;
  projectId: string;
  type: ResourceType;
  name: string;
  capacity?: number | null;
  availability?: Record<string, unknown> | null;
  cost?: number | null;
  calendarId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `ResourceAssignmentResponse`. */
export interface ResourceAssignment {
  id: string;
  resourceId: string;
  workItemId: string;
  units?: number | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  cost?: number | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `LoadConflictResponse` (résultat calculé, non paginé, lecture seule). */
export interface LoadConflict {
  resourceId: string;
  resourceName?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  assignedUnits?: number | null;
  capacity?: number | null;
  overloaded: boolean;
  suggestions: string[];
}

/** DTO aligné sur `OverloadExceptionResponse`. */
export interface OverloadException {
  id: string;
  projectId: string;
  resourceId: string;
  periodStart?: string | null;
  periodEnd?: string | null;
  confirmedByUserId?: string | null;
  reason?: string | null;
  createdAt: string;
  updatedAt: string;
}

function parseResource(data: unknown): Resource {
  const record = asRecord(data, 'resource');
  requireString(record, 'id', 'resource');
  requireString(record, 'projectId', 'resource');
  requireString(record, 'name', 'resource');
  requireEnum(record, 'type', RESOURCE_TYPES, 'resource');
  return data as Resource;
}

function parseResourceAssignment(data: unknown): ResourceAssignment {
  const record = asRecord(data, 'resourceAssignment');
  requireString(record, 'id', 'resourceAssignment');
  requireString(record, 'resourceId', 'resourceAssignment');
  requireString(record, 'workItemId', 'resourceAssignment');
  return data as ResourceAssignment;
}

function parseLoadConflict(data: unknown): LoadConflict {
  const record = asRecord(data, 'loadConflict');
  requireString(record, 'resourceId', 'loadConflict');
  if (typeof record.overloaded !== 'boolean') {
    throw new Error('Réponse PM invalide (loadConflict) : champ « overloaded » manquant');
  }
  return data as LoadConflict;
}

function parseOverloadException(data: unknown): OverloadException {
  const record = asRecord(data, 'overloadException');
  requireString(record, 'id', 'overloadException');
  requireString(record, 'projectId', 'overloadException');
  requireString(record, 'resourceId', 'overloadException');
  return data as OverloadException;
}

export const listResources = (projectId: string, query: ListQuery = {}): Promise<Page<Resource>> =>
  fetchPage(`/api/v1/projects/${projectId}/resources`, query, parseResource);

export const getResource = async (projectId: string, resourceId: string): Promise<Resource> =>
  parseResource(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/resources/${resourceId}`,
    ),
  );

export const listResourceAssignments = (
  projectId: string,
  resourceId: string,
  query: ListQuery = {},
): Promise<Page<ResourceAssignment>> =>
  fetchPage(
    `/api/v1/projects/${projectId}/resources/${resourceId}/assignments`,
    query,
    parseResourceAssignment,
  );

export const getResourceAssignment = async (
  projectId: string,
  resourceId: string,
  assignmentId: string,
): Promise<ResourceAssignment> =>
  parseResourceAssignment(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/resources/${resourceId}/assignments/${assignmentId}`,
    ),
  );

/** Détection des conflits de charge : renvoie une liste (non paginée), lecture seule. */
export const listLoadConflicts = async (projectId: string): Promise<LoadConflict[]> => {
  const raw = await projectManagementClient!.get<unknown>(
    `/api/v1/projects/${projectId}/resource-conflicts`,
  );
  if (!Array.isArray(raw)) {
    throw new Error('Réponse PM invalide (loadConflict) : liste attendue');
  }
  return raw.map(parseLoadConflict);
};

export const listOverloadExceptions = (
  projectId: string,
  query: ListQuery = {},
): Promise<Page<OverloadException>> =>
  fetchPage(`/api/v1/projects/${projectId}/overload-exceptions`, query, parseOverloadException);

export const getOverloadException = async (
  projectId: string,
  exceptionId: string,
): Promise<OverloadException> =>
  parseOverloadException(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/overload-exceptions/${exceptionId}`,
    ),
  );

// --- Finance — PMS-FIN-001..004 (lecture seule) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.BudgetType`. */
export type BudgetType = 'INITIAL' | 'REVISED' | 'CONTINGENCY';
const BUDGET_TYPES: readonly BudgetType[] = ['INITIAL', 'REVISED', 'CONTINGENCY'];

/** Enum aligné sur `fr.ece.project_management_service.enums.CostCategory`. */
export type CostCategory = 'LABOR' | 'MATERIAL' | 'EQUIPMENT' | 'SUBCONTRACTING' | 'OTHER';
const COST_CATEGORIES: readonly CostCategory[] = [
  'LABOR',
  'MATERIAL',
  'EQUIPMENT',
  'SUBCONTRACTING',
  'OTHER',
];

/** DTO aligné sur `BudgetResponse`. */
export interface Budget {
  id: string;
  projectId: string;
  type: BudgetType;
  currency: string;
  amount: number;
  periodStart?: string | null;
  periodEnd?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `CostRecordResponse`. */
export interface CostRecord {
  id: string;
  projectId: string;
  workItemId?: string | null;
  resourceId?: string | null;
  category: CostCategory;
  amount: number;
  planned: boolean;
  recordDate?: string | null;
  currency: string;
  source?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `BudgetVarianceResponse` (écart prévu/réalisé agrégé par devise, liste non paginée). */
export interface BudgetVariance {
  currency: string;
  budgetTotal: number;
  plannedCostTotal: number;
  actualCostTotal: number;
  variance: number;
}

function parseBudget(data: unknown): Budget {
  const record = asRecord(data, 'budget');
  requireString(record, 'id', 'budget');
  requireString(record, 'projectId', 'budget');
  requireString(record, 'currency', 'budget');
  requireEnum(record, 'type', BUDGET_TYPES, 'budget');
  return data as Budget;
}

function parseCostRecord(data: unknown): CostRecord {
  const record = asRecord(data, 'costRecord');
  requireString(record, 'id', 'costRecord');
  requireString(record, 'projectId', 'costRecord');
  requireEnum(record, 'category', COST_CATEGORIES, 'costRecord');
  if (typeof record.planned !== 'boolean') {
    throw new Error('Réponse PM invalide (costRecord) : champ « planned » manquant');
  }
  return data as CostRecord;
}

function parseBudgetVariance(data: unknown): BudgetVariance {
  const record = asRecord(data, 'budgetVariance');
  requireString(record, 'currency', 'budgetVariance');
  requireNumber(record, 'budgetTotal', 'budgetVariance');
  requireNumber(record, 'actualCostTotal', 'budgetVariance');
  requireNumber(record, 'variance', 'budgetVariance');
  return data as BudgetVariance;
}

export const listBudgets = (projectId: string, query: ListQuery = {}): Promise<Page<Budget>> =>
  fetchPage(`/api/v1/projects/${projectId}/budgets`, query, parseBudget);

export const getBudget = async (projectId: string, budgetId: string): Promise<Budget> =>
  parseBudget(
    await projectManagementClient!.get<unknown>(
      `/api/v1/projects/${projectId}/budgets/${budgetId}`,
    ),
  );

export const listCosts = (projectId: string, query: ListQuery = {}): Promise<Page<CostRecord>> =>
  fetchPage(`/api/v1/projects/${projectId}/costs`, query, parseCostRecord);

export const getCost = async (projectId: string, costId: string): Promise<CostRecord> =>
  parseCostRecord(
    await projectManagementClient!.get<unknown>(`/api/v1/projects/${projectId}/costs/${costId}`),
  );

/** Écart prévu/réalisé par devise : renvoie une liste (non paginée), lecture seule. */
export const listBudgetVariances = async (projectId: string): Promise<BudgetVariance[]> => {
  const raw = await projectManagementClient!.get<unknown>(
    `/api/v1/projects/${projectId}/budget-vs-actual`,
  );
  if (!Array.isArray(raw)) {
    throw new Error('Réponse PM invalide (budgetVariance) : liste attendue');
  }
  return raw.map(parseBudgetVariance);
};

// --- Exécution — PMS-EXEC-001..005 (lecture seule) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.ExecutionStatus`. */
export type ExecutionStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'DONE';
const EXECUTION_STATUSES: readonly ExecutionStatus[] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE'];

function requireBoolean(record: Record<string, unknown>, field: string, label: string): void {
  if (typeof record[field] !== 'boolean') {
    throw new Error(`Réponse PM invalide (${label}) : champ « ${field} » manquant`);
  }
}

/** DTO aligné sur `ExecutionUpdateResponse` (statut nullable si aucune mise à jour). */
export interface ExecutionUpdate {
  id: string;
  workItemId: string;
  progress?: number | null;
  status?: ExecutionStatus | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  authorUserId?: string | null;
  createdAt: string;
}

/** DTO aligné sur `ProgressResponse` (avancement effectif, propre ou calculé). */
export interface ProgressEntry {
  workItemId: string;
  name: string;
  parentId?: string | null;
  ownProgress?: number | null;
  progress?: number | null;
  status?: ExecutionStatus | null;
  hasChildren: boolean;
}

/** DTO aligné sur `VarianceResponse` (écarts planifié/réel en jours). */
export interface ExecutionVariance {
  workItemId: string;
  workItemName: string;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  startVarianceDays?: number | null;
  endVarianceDays?: number | null;
  durationVarianceDays?: number | null;
  status?: ExecutionStatus | null;
  progress?: number | null;
}

function parseExecutionUpdate(data: unknown): ExecutionUpdate {
  const record = asRecord(data, 'executionUpdate');
  requireString(record, 'id', 'executionUpdate');
  requireString(record, 'workItemId', 'executionUpdate');
  if (record.status != null) requireEnum(record, 'status', EXECUTION_STATUSES, 'executionUpdate');
  return data as ExecutionUpdate;
}

function parseProgressEntry(data: unknown): ProgressEntry {
  const record = asRecord(data, 'progress');
  requireString(record, 'workItemId', 'progress');
  requireString(record, 'name', 'progress');
  requireBoolean(record, 'hasChildren', 'progress');
  if (record.status != null) requireEnum(record, 'status', EXECUTION_STATUSES, 'progress');
  return data as ProgressEntry;
}

function parseExecutionVariance(data: unknown): ExecutionVariance {
  const record = asRecord(data, 'variance');
  requireString(record, 'workItemId', 'variance');
  requireString(record, 'workItemName', 'variance');
  if (record.status != null) requireEnum(record, 'status', EXECUTION_STATUSES, 'variance');
  return data as ExecutionVariance;
}

async function fetchJsonList<T>(path: string, parse: (item: unknown) => T): Promise<T[]> {
  const raw = await projectManagementClient!.get<unknown>(path);
  if (!Array.isArray(raw)) {
    throw new Error('Réponse PM invalide : liste attendue');
  }
  return raw.map(parse);
}

export const listExecutionUpdates = (
  projectId: string,
  query: ListQuery & { workItemId?: string } = {},
): Promise<Page<ExecutionUpdate>> =>
  fetchPage(`/api/v1/projects/${projectId}/execution-updates`, query, parseExecutionUpdate);

export const listProgress = (projectId: string): Promise<ProgressEntry[]> =>
  fetchJsonList(`/api/v1/projects/${projectId}/progress`, parseProgressEntry);

export const listExecutionVariances = (projectId: string): Promise<ExecutionVariance[]> =>
  fetchJsonList(`/api/v1/projects/${projectId}/variances`, parseExecutionVariance);

// --- Reporting — PMS-REP-001/002/003 (lecture seule) ---
/** Résumé budgétaire d'une devise (`ProjectDashboardResponse.BudgetSummary`). */
export interface DashboardBudgetSummary {
  currency: string;
  budgetTotal: number;
  actualCostTotal: number;
  variance: number;
}

/** DTO aligné sur `ProjectDashboardResponse`. */
export interface ProjectDashboard {
  projectId: string;
  totalWorkItems: number;
  workItemsByStatus: Record<string, number>;
  overallProgress: number;
  completedWorkItems: number;
  startedWorkItems: number;
  lateWorkItems: number;
  budget: DashboardBudgetSummary[];
}

/** DTO aligné sur `ScheduleViewRow`. */
export interface ScheduleViewRow {
  workItemId: string;
  name: string;
  type: WorkItemType;
  status: WorkItemStatus;
  parentId?: string | null;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  progress?: number | null;
  endVarianceDays?: number | null;
}

/** DTO aligné sur `ScheduleViewResponse`. */
export interface ScheduleView {
  projectId: string;
  totalRows: number;
  rows: ScheduleViewRow[];
}

function parseScheduleViewRow(data: unknown): ScheduleViewRow {
  const record = asRecord(data, 'scheduleRow');
  requireString(record, 'workItemId', 'scheduleRow');
  requireString(record, 'name', 'scheduleRow');
  requireEnum(record, 'type', WORK_ITEM_TYPES, 'scheduleRow');
  requireEnum(record, 'status', WORK_ITEM_STATUSES, 'scheduleRow');
  return data as ScheduleViewRow;
}

function parseProjectDashboard(data: unknown): ProjectDashboard {
  const record = asRecord(data, 'dashboard');
  requireString(record, 'projectId', 'dashboard');
  return data as ProjectDashboard;
}

function parseScheduleView(data: unknown): ScheduleView {
  const record = asRecord(data, 'scheduleView');
  requireString(record, 'projectId', 'scheduleView');
  if (!Array.isArray(record.rows)) {
    throw new Error('Réponse PM invalide (scheduleView) : champ « rows » manquant');
  }
  return { ...(data as ScheduleView), rows: record.rows.map(parseScheduleViewRow) };
}

export const getProjectDashboard = async (projectId: string): Promise<ProjectDashboard> =>
  parseProjectDashboard(
    await projectManagementClient!.get<unknown>(`/api/v1/projects/${projectId}/reports`),
  );

export const getScheduleView = async (
  projectId: string,
  filters: { status?: WorkItemStatus; type?: WorkItemType } = {},
): Promise<ScheduleView> =>
  parseScheduleView(
    await projectManagementClient!.get<unknown>(`/api/v1/projects/${projectId}/reports/schedule`, {
      params: filters,
    }),
  );

export const listReportProgress = (projectId: string): Promise<ProgressEntry[]> =>
  fetchJsonList(`/api/v1/projects/${projectId}/reports/progress`, parseProgressEntry);

// --- Audit — PMS §11 (lecture seule) ---
/** Enum aligné sur `fr.ece.project_management_service.enums.AuditAction`. */
export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'INVITE'
  | 'ACCEPT_INVITATION'
  | 'DECLINE_INVITATION'
  | 'GRANT_PERMISSION'
  | 'REVOKE_PERMISSION'
  | 'ASSIGN'
  | 'UNASSIGN';
const AUDIT_ACTIONS: readonly AuditAction[] = [
  'CREATE',
  'UPDATE',
  'DELETE',
  'ARCHIVE',
  'RESTORE',
  'INVITE',
  'ACCEPT_INVITATION',
  'DECLINE_INVITATION',
  'GRANT_PERMISSION',
  'REVOKE_PERMISSION',
  'ASSIGN',
  'UNASSIGN',
];

/** DTO aligné sur `AuditRecordResponse`. */
export interface AuditRecord {
  id: string;
  actorUserId?: string | null;
  action: AuditAction;
  resourceType?: string | null;
  resourceId?: string | null;
  organizationId?: string | null;
  projectId?: string | null;
  correlationId?: string | null;
  changeSummary?: Record<string, unknown> | null;
  occurredAt: string;
}

function parseAuditRecord(data: unknown): AuditRecord {
  const record = asRecord(data, 'auditRecord');
  requireString(record, 'id', 'auditRecord');
  requireEnum(record, 'action', AUDIT_ACTIONS, 'auditRecord');
  return data as AuditRecord;
}

export const listAuditRecords = (
  projectId: string,
  query: ListQuery = {},
): Promise<Page<AuditRecord>> =>
  fetchPage(`/api/v1/projects/${projectId}/audit`, query, parseAuditRecord);

// =============================================================================
// Mutations — contrat confirmé par l'OpenAPI du service (project-management.json,
// OpenAPI 3.1, préfixe /api/v1, Bearer JWT). Les payloads ci-dessous reprennent
// les schémas *CreateRequest / *UpdateRequest ; seuls les champs listés dans
// `required` sont obligatoires, les autres sont optionnels ou nullables.
// =============================================================================

// --- Organisations ---
/** DTO aligné sur `OrganizationCreateRequest`. */
export interface OrganizationCreateRequest {
  name: string;
  description?: string;
}

/** DTO aligné sur `OrganizationUpdateRequest`. */
export interface OrganizationUpdateRequest {
  name: string;
  description?: string;
  status: OrganizationStatus;
}

/** Enum aligné sur `OrganizationPermissionGrantRequest.permissionCode`. */
export type OrganizationPermissionCode = 'MANAGE_MEMBERS' | 'MANAGE_ORGANIZATION';
const ORGANIZATION_PERMISSION_CODES: readonly OrganizationPermissionCode[] = [
  'MANAGE_MEMBERS',
  'MANAGE_ORGANIZATION',
];

/** DTO aligné sur `OrganizationPermissionGrantRequest`. */
export interface OrganizationPermissionGrantRequest {
  adminUserId: string;
  permissionCode: OrganizationPermissionCode;
}

/** DTO aligné sur `OrganizationMemberAddRequest`. */
export interface OrganizationMemberAddRequest {
  userId: string;
}

/** DTO aligné sur `OrganizationMembershipUpdateRequest`. */
export interface OrganizationMembershipUpdateRequest {
  status: MembershipStatus;
}

/** DTO aligné sur `OrganizationInvitationRequest`. */
export interface OrganizationInvitationRequest {
  inviteeUserId: string;
  inviteeEmail?: string;
}

export const createOrganization = async (body: OrganizationCreateRequest): Promise<Organization> =>
  parseOrganization(await projectManagementClient!.post<unknown>('/api/v1/organizations', body));

export const updateOrganization = async (
  organizationId: string,
  body: OrganizationUpdateRequest,
): Promise<Organization> =>
  parseOrganization(
    await projectManagementClient!.put<unknown>(`/api/v1/organizations/${organizationId}`, body),
  );

export const addOrganizationMember = async (
  organizationId: string,
  body: OrganizationMemberAddRequest,
): Promise<OrganizationMembership> =>
  parseOrganizationMembership(
    await projectManagementClient!.post<unknown>(
      `/api/v1/organizations/${organizationId}/members`,
      body,
    ),
  );

export const updateOrganizationMember = async (
  organizationId: string,
  membershipId: string,
  body: OrganizationMembershipUpdateRequest,
): Promise<OrganizationMembership> =>
  parseOrganizationMembership(
    await projectManagementClient!.put<unknown>(
      `/api/v1/organizations/${organizationId}/members/${membershipId}`,
      body,
    ),
  );

export const removeOrganizationMember = async (
  organizationId: string,
  membershipId: string,
): Promise<void> => {
  await projectManagementClient!.delete(
    `/api/v1/organizations/${organizationId}/members/${membershipId}`,
  );
};

export const grantOrganizationPermission = async (
  organizationId: string,
  body: OrganizationPermissionGrantRequest,
): Promise<OrganizationPermission> => {
  // Validation ergonomique côté client (SEC-30 : le serveur revalide toujours).
  if (!ORGANIZATION_PERMISSION_CODES.includes(body.permissionCode)) {
    throw new Error(`Permission organisation invalide : ${body.permissionCode}`);
  }
  return parseOrganizationPermission(
    await projectManagementClient!.post<unknown>(
      `/api/v1/organizations/${organizationId}/permissions`,
      body,
    ),
  );
};

export const revokeOrganizationPermission = async (
  organizationId: string,
  grantId: string,
): Promise<void> => {
  await projectManagementClient!.delete(
    `/api/v1/organizations/${organizationId}/permissions/${grantId}`,
  );
};

export const createOrganizationInvitation = async (
  organizationId: string,
  body: OrganizationInvitationRequest,
): Promise<OrganizationInvitation> =>
  parseOrganizationInvitation(
    await projectManagementClient!.post<unknown>(
      `/api/v1/organizations/${organizationId}/invitations`,
      body,
    ),
  );

export const acceptOrganizationInvitation = async (
  organizationId: string,
  invitationId: string,
): Promise<OrganizationInvitation> =>
  parseOrganizationInvitation(
    await projectManagementClient!.post<unknown>(
      `/api/v1/organizations/${organizationId}/invitations/${invitationId}/accept`,
    ),
  );

export const declineOrganizationInvitation = async (
  organizationId: string,
  invitationId: string,
): Promise<OrganizationInvitation> =>
  parseOrganizationInvitation(
    await projectManagementClient!.post<unknown>(
      `/api/v1/organizations/${organizationId}/invitations/${invitationId}/decline`,
    ),
  );

// --- Projets ---
/** DTO aligné sur `ProjectCreateRequest`. */
export interface ProjectCreateRequest {
  organizationId: string;
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
}

/** DTO aligné sur `ProjectUpdateRequest`. */
export interface ProjectUpdateRequest {
  name: string;
  description?: string;
  status: ProjectStatus;
  startDate?: string;
  endDate?: string;
}

/** DTO aligné sur `ProjectMemberAddRequest`. */
export interface ProjectMemberAddRequest {
  userId: string;
  role: string;
}

/** DTO aligné sur `ProjectMembershipUpdateRequest`. */
export interface ProjectMembershipUpdateRequest {
  role?: string;
  status: MembershipStatus;
}

export const createProject = async (body: ProjectCreateRequest): Promise<Project> =>
  parseProject(await projectManagementClient!.post<unknown>('/api/v1/projects', body));

export const updateProject = async (
  projectId: string,
  body: ProjectUpdateRequest,
): Promise<Project> =>
  parseProject(await projectManagementClient!.put<unknown>(`/api/v1/projects/${projectId}`, body));

export const deleteProject = async (projectId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}`);
};

export const archiveProject = async (projectId: string): Promise<Project> =>
  parseProject(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/archive`),
  );

export const restoreProject = async (projectId: string): Promise<Project> =>
  parseProject(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/restore`),
  );

export const addProjectMember = async (
  projectId: string,
  body: ProjectMemberAddRequest,
): Promise<ProjectMembership> =>
  parseProjectMembership(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/members`, body),
  );

export const updateProjectMember = async (
  projectId: string,
  membershipId: string,
  body: ProjectMembershipUpdateRequest,
): Promise<ProjectMembership> =>
  parseProjectMembership(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/members/${membershipId}`,
      body,
    ),
  );

export const removeProjectMember = async (
  projectId: string,
  membershipId: string,
): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/members/${membershipId}`);
};

// --- Structure de découpage (WBS) ---
/** DTO aligné sur `WorkItemCreateRequest`. */
export interface WorkItemCreateRequest {
  parentId?: string;
  type: WorkItemType;
  name: string;
  description?: string;
  duration?: number;
  plannedStart?: string;
  plannedEnd?: string;
}

/** DTO aligné sur `WorkItemUpdateRequest`. */
export interface WorkItemUpdateRequest {
  type: WorkItemType;
  name: string;
  description?: string;
  duration?: number;
  plannedStart?: string;
  plannedEnd?: string;
  status: WorkItemStatus;
}

/** DTO aligné sur `WorkItemMoveRequest`. */
export interface WorkItemMoveRequest {
  parentId?: string;
  position?: number;
}

/** DTO aligné sur `MilestoneCreateRequest`. */
export interface MilestoneCreateRequest {
  workItemId?: string;
  name: string;
  date: string;
}

/** DTO aligné sur `MilestoneUpdateRequest`. */
export interface MilestoneUpdateRequest {
  workItemId?: string;
  name: string;
  date: string;
}

export const createWorkItem = async (
  projectId: string,
  body: WorkItemCreateRequest,
): Promise<WorkItem> =>
  parseWorkItem(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/work-items`, body),
  );

export const updateWorkItem = async (
  projectId: string,
  workItemId: string,
  body: WorkItemUpdateRequest,
): Promise<WorkItem> =>
  parseWorkItem(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/work-items/${workItemId}`,
      body,
    ),
  );

export const deleteWorkItem = async (projectId: string, workItemId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/work-items/${workItemId}`);
};

export const moveWorkItem = async (
  projectId: string,
  workItemId: string,
  body: WorkItemMoveRequest,
): Promise<WorkItem> =>
  parseWorkItem(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/work-items/${workItemId}/move`,
      body,
    ),
  );

export const createMilestone = async (
  projectId: string,
  body: MilestoneCreateRequest,
): Promise<Milestone> =>
  parseMilestone(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/milestones`, body),
  );

export const updateMilestone = async (
  projectId: string,
  milestoneId: string,
  body: MilestoneUpdateRequest,
): Promise<Milestone> =>
  parseMilestone(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/milestones/${milestoneId}`,
      body,
    ),
  );

export const deleteMilestone = async (projectId: string, milestoneId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/milestones/${milestoneId}`);
};

// --- Planification ---
/** DTO aligné sur `SchedulingResultResponse`. */
export interface SchedulingResult {
  projectId: string;
  calculatedAt: string;
  updatedActivities: number;
  criticalPath: string[];
  warnings: string[];
}

/** DTO aligné sur `CalendarCreateRequest`. */
export interface CalendarCreateRequest {
  scope: CalendarScope;
  scopeRefId?: string;
  timezone: string;
  workingRules?: Record<string, unknown>;
}

/** DTO aligné sur `CalendarUpdateRequest`. */
export interface CalendarUpdateRequest {
  scopeRefId?: string;
  timezone: string;
  workingRules?: Record<string, unknown>;
}

/** DTO aligné sur `CalendarExceptionCreateRequest`. */
export interface CalendarExceptionCreateRequest {
  periodStart: string;
  periodEnd: string;
  type: string;
}

/** DTO aligné sur `DependencyCreateRequest`. */
export interface DependencyCreateRequest {
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  lag?: number;
}

/** DTO aligné sur `DependencyUpdateRequest`. */
export interface DependencyUpdateRequest {
  type: DependencyType;
  lag?: number;
}

/** DTO aligné sur `ConstraintCreateRequest`. */
export interface ConstraintCreateRequest {
  workItemId: string;
  type: ConstraintType;
  constraintDate: string;
  parameters?: Record<string, unknown>;
}

/** DTO aligné sur `ConstraintUpdateRequest`. */
export interface ConstraintUpdateRequest {
  type: ConstraintType;
  constraintDate: string;
  parameters?: Record<string, unknown>;
}

/** DTO aligné sur `BaselineCreateRequest`. */
export interface BaselineCreateRequest {
  versionLabel: string;
  referenceDate?: string;
}

function parseSchedulingResult(data: unknown): SchedulingResult {
  const record = asRecord(data, 'schedulingResult');
  requireString(record, 'projectId', 'schedulingResult');
  requireNumber(record, 'updatedActivities', 'schedulingResult');
  return data as SchedulingResult;
}

/** Relance le recalcul d'ordonnancement du projet (POST /scheduling/recalculate). */
export const recalculateScheduling = async (projectId: string): Promise<SchedulingResult> =>
  parseSchedulingResult(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/scheduling/recalculate`,
    ),
  );

export const createCalendar = async (
  projectId: string,
  body: CalendarCreateRequest,
): Promise<Calendar> =>
  parseCalendar(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/calendars`, body),
  );

export const updateCalendar = async (
  projectId: string,
  calendarId: string,
  body: CalendarUpdateRequest,
): Promise<Calendar> =>
  parseCalendar(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/calendars/${calendarId}`,
      body,
    ),
  );

export const deleteCalendar = async (projectId: string, calendarId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/calendars/${calendarId}`);
};

export const createCalendarException = async (
  projectId: string,
  calendarId: string,
  body: CalendarExceptionCreateRequest,
): Promise<CalendarException> =>
  parseCalendarException(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/calendars/${calendarId}/exceptions`,
      body,
    ),
  );

export const deleteCalendarException = async (
  projectId: string,
  calendarId: string,
  exceptionId: string,
): Promise<void> => {
  await projectManagementClient!.delete(
    `/api/v1/projects/${projectId}/calendars/${calendarId}/exceptions/${exceptionId}`,
  );
};

export const createDependency = async (
  projectId: string,
  body: DependencyCreateRequest,
): Promise<Dependency> =>
  parseDependency(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/dependencies`,
      body,
    ),
  );

export const updateDependency = async (
  projectId: string,
  dependencyId: string,
  body: DependencyUpdateRequest,
): Promise<Dependency> =>
  parseDependency(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/dependencies/${dependencyId}`,
      body,
    ),
  );

export const deleteDependency = async (projectId: string, dependencyId: string): Promise<void> => {
  await projectManagementClient!.delete(
    `/api/v1/projects/${projectId}/dependencies/${dependencyId}`,
  );
};

export const createConstraint = async (
  projectId: string,
  body: ConstraintCreateRequest,
): Promise<Constraint> =>
  parseConstraint(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/constraints`, body),
  );

export const updateConstraint = async (
  projectId: string,
  constraintId: string,
  body: ConstraintUpdateRequest,
): Promise<Constraint> =>
  parseConstraint(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/constraints/${constraintId}`,
      body,
    ),
  );

export const deleteConstraint = async (projectId: string, constraintId: string): Promise<void> => {
  await projectManagementClient!.delete(
    `/api/v1/projects/${projectId}/constraints/${constraintId}`,
  );
};

export const createBaseline = async (
  projectId: string,
  body: BaselineCreateRequest,
): Promise<Baseline> =>
  parseBaseline(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/baselines`, body),
  );

export const approveBaseline = async (projectId: string, baselineId: string): Promise<Baseline> =>
  parseBaseline(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/baselines/${baselineId}/approve`,
    ),
  );

// --- Ressources ---
/** DTO aligné sur `ResourceCreateRequest`. */
export interface ResourceCreateRequest {
  type: ResourceType;
  name: string;
  capacity?: number;
  availability?: Record<string, unknown>;
  cost?: number;
  calendarId?: string;
}

/** DTO aligné sur `ResourceUpdateRequest`. */
export interface ResourceUpdateRequest {
  type: ResourceType;
  name: string;
  capacity?: number;
  availability?: Record<string, unknown>;
  cost?: number;
  calendarId?: string;
}

/** DTO aligné sur `ResourceAssignmentCreateRequest`. */
export interface ResourceAssignmentCreateRequest {
  workItemId: string;
  units: number;
  periodStart?: string;
  periodEnd?: string;
  cost?: number;
}

/** DTO aligné sur `ResourceAssignmentUpdateRequest`. */
export interface ResourceAssignmentUpdateRequest {
  units: number;
  periodStart?: string;
  periodEnd?: string;
  cost?: number;
}

/** DTO aligné sur `OverloadExceptionCreateRequest`. */
export interface OverloadExceptionCreateRequest {
  resourceId: string;
  periodStart: string;
  periodEnd: string;
  reason?: string;
}

export const createResource = async (
  projectId: string,
  body: ResourceCreateRequest,
): Promise<Resource> =>
  parseResource(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/resources`, body),
  );

export const updateResource = async (
  projectId: string,
  resourceId: string,
  body: ResourceUpdateRequest,
): Promise<Resource> =>
  parseResource(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/resources/${resourceId}`,
      body,
    ),
  );

export const deleteResource = async (projectId: string, resourceId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/resources/${resourceId}`);
};

export const createResourceAssignment = async (
  projectId: string,
  resourceId: string,
  body: ResourceAssignmentCreateRequest,
): Promise<ResourceAssignment> =>
  parseResourceAssignment(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/resources/${resourceId}/assignments`,
      body,
    ),
  );

export const updateResourceAssignment = async (
  projectId: string,
  resourceId: string,
  assignmentId: string,
  body: ResourceAssignmentUpdateRequest,
): Promise<ResourceAssignment> =>
  parseResourceAssignment(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/resources/${resourceId}/assignments/${assignmentId}`,
      body,
    ),
  );

export const deleteResourceAssignment = async (
  projectId: string,
  resourceId: string,
  assignmentId: string,
): Promise<void> => {
  await projectManagementClient!.delete(
    `/api/v1/projects/${projectId}/resources/${resourceId}/assignments/${assignmentId}`,
  );
};

export const createOverloadException = async (
  projectId: string,
  body: OverloadExceptionCreateRequest,
): Promise<OverloadException> =>
  parseOverloadException(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/overload-exceptions`,
      body,
    ),
  );

// --- Finance ---
/** DTO aligné sur `BudgetCreateRequest`. */
export interface BudgetCreateRequest {
  type: BudgetType;
  currency: string;
  amount: number;
  periodStart?: string;
  periodEnd?: string;
}

/** DTO aligné sur `BudgetUpdateRequest`. */
export interface BudgetUpdateRequest {
  type: BudgetType;
  currency: string;
  amount: number;
  periodStart?: string;
  periodEnd?: string;
}

/** DTO aligné sur `CostRecordCreateRequest`. */
export interface CostRecordCreateRequest {
  workItemId?: string;
  resourceId?: string;
  category: CostCategory;
  amount: number;
  planned: boolean;
  recordDate: string;
  currency: string;
  source?: string;
}

/** Le PUT /costs/{id} accepte le même corps que la création (OpenAPI). */
export type CostRecordUpdateRequest = CostRecordCreateRequest;

export const createBudget = async (projectId: string, body: BudgetCreateRequest): Promise<Budget> =>
  parseBudget(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/budgets`, body),
  );

export const updateBudget = async (
  projectId: string,
  budgetId: string,
  body: BudgetUpdateRequest,
): Promise<Budget> =>
  parseBudget(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/budgets/${budgetId}`,
      body,
    ),
  );

export const deleteBudget = async (projectId: string, budgetId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/budgets/${budgetId}`);
};

export const createCost = async (
  projectId: string,
  body: CostRecordCreateRequest,
): Promise<CostRecord> =>
  parseCostRecord(
    await projectManagementClient!.post<unknown>(`/api/v1/projects/${projectId}/costs`, body),
  );

export const updateCost = async (
  projectId: string,
  costId: string,
  body: CostRecordUpdateRequest,
): Promise<CostRecord> =>
  parseCostRecord(
    await projectManagementClient!.put<unknown>(
      `/api/v1/projects/${projectId}/costs/${costId}`,
      body,
    ),
  );

export const deleteCost = async (projectId: string, costId: string): Promise<void> => {
  await projectManagementClient!.delete(`/api/v1/projects/${projectId}/costs/${costId}`);
};

// --- Exécution ---
/** DTO aligné sur `ExecutionUpdateCreateRequest`. */
export interface ExecutionUpdateCreateRequest {
  workItemId: string;
  progress: number;
  status: ExecutionStatus;
  actualStart?: string;
  actualEnd?: string;
}

export const createExecutionUpdate = async (
  projectId: string,
  body: ExecutionUpdateCreateRequest,
): Promise<ExecutionUpdate> =>
  parseExecutionUpdate(
    await projectManagementClient!.post<unknown>(
      `/api/v1/projects/${projectId}/execution-updates`,
      body,
    ),
  );

// --- Reporting ---
export interface ReportExportOptions {
  format?: string;
  share?: boolean;
}

/**
 * Exporte le rapport projet (GET /reports/export, réponse binaire tout format :
 * PDF/CSV selon `format`). Renvoie un `Blob` ; le téléchargement effectif
 * (nom de fichier, `URL.createObjectURL`) reste à la charge de l'appelant.
 */
export const exportProjectReport = async (
  projectId: string,
  options: ReportExportOptions = {},
): Promise<Blob> =>
  projectManagementClient!.getBlob(`/api/v1/projects/${projectId}/reports/export`, {
    params: { format: options.format, share: options.share },
    headers: { Accept: '*/*' },
  });
