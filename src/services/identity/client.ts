import { serviceEndpoints } from 'services/env';
import {
  type HttpClient,
  type Page,
  type RawPage,
  type RequestOptions,
  createHttpClient,
  normalizePage,
} from 'services/http';

const baseUrl = serviceEndpoints.identity;

export const identityConfigured = Boolean(baseUrl);

// Contrat confirmé avec l'OpenAPI Identity Service (`identity-docs.json`,
// OpenAPI 3.1, préfixe `/api/v1`, Bearer JWT, erreurs `{code,message,...}`).
export const identityClient: HttpClient | null = baseUrl ? createHttpClient(baseUrl) : null;

function requireClient(): HttpClient {
  if (!identityClient) {
    throw new Error('Identity Service non configuré (VITE_IDENTITY_API_BASE_URL absente)');
  }
  return identityClient;
}

// =============================================================================
// Identité — /api/v1/identities
// =============================================================================

/** Enum aligné sur `AccountStatus` (contrat confirmé). */
export type AccountLifecycleStatus =
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DISABLED'
  | 'DELETED'
  | 'ANONYMIZED';

/** Enum aligné sur `AccountType`. */
export type AccountType = 'STANDARD' | 'ADMIN';

const ACCOUNT_STATUSES: readonly AccountLifecycleStatus[] = [
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'DISABLED',
  'DELETED',
  'ANONYMIZED',
];

/** DTO aligné sur `UserIdentityResponse`. */
export interface UserIdentity {
  id: string;
  email: string;
  pendingEmail?: string | null;
  emailVerified: boolean;
  firstName?: string | null;
  lastName?: string | null;
  phoneNumber?: string | null;
  status: AccountLifecycleStatus;
  accountType: AccountType;
  createdAt: string;
  updatedAt: string;
  operationId?: string | null;
}

function parseUserIdentity(data: unknown): UserIdentity {
  if (!data || typeof data !== 'object') {
    throw new Error('Réponse Identity invalide : corps non exploitable');
  }
  const record = data as Record<string, unknown>;
  const status = record.status;
  if (
    typeof record.id !== 'string' ||
    typeof record.email !== 'string' ||
    typeof status !== 'string' ||
    !ACCOUNT_STATUSES.includes(status as AccountLifecycleStatus)
  ) {
    throw new Error('Réponse Identity invalide : champs requis manquants');
  }
  return data as UserIdentity;
}

/** `GET /api/v1/identities/me` — identité ASPEN du titulaire actif. */
export const getMyIdentity = async (): Promise<UserIdentity> =>
  parseUserIdentity(await requireClient().get<unknown>('/api/v1/identities/me'));

/** `GET /api/v1/identities/{id}` — lecture admin d'une identité. */
export const getIdentityById = async (id: string): Promise<UserIdentity> =>
  parseUserIdentity(await requireClient().get<unknown>(`/api/v1/identities/${id}`));

/** DTO aligné sur `UserIdentityCreateRequest`. */
export interface UserIdentityCreateRequest {
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  accountType?: AccountType;
}

/** `POST /api/v1/identities` — création d'identité (201). */
export const createIdentity = async (body: UserIdentityCreateRequest): Promise<UserIdentity> =>
  parseUserIdentity(await requireClient().post<unknown>('/api/v1/identities', body));

/** DTO aligné sur `UserIdentityUpdateRequest` (PATCH /identities/me). */
export interface UserIdentityUpdateRequest {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
}

/** `PATCH /api/v1/identities/me` — mise à jour du profil de base. */
export const updateMyIdentity = async (body: UserIdentityUpdateRequest): Promise<UserIdentity> =>
  parseUserIdentity(await requireClient().patch<unknown>('/api/v1/identities/me', body));

/** DTO aligné sur `UserIdentityEmailChangeRequest`. */
export interface EmailChangeRequest {
  newEmail: string;
}

/** `PATCH /api/v1/identities/me/email` — initie un changement d'e-mail. */
export const initiateMyEmailChange = async (body: EmailChangeRequest): Promise<UserIdentity> =>
  parseUserIdentity(await requireClient().patch<unknown>('/api/v1/identities/me/email', body));

/** `POST /api/v1/identities/me/email/confirmation` — confirme le changement d'e-mail. */
export const confirmMyEmailChange = async (): Promise<UserIdentity> =>
  parseUserIdentity(
    await requireClient().post<unknown>('/api/v1/identities/me/email/confirmation'),
  );

/** `POST /api/v1/identities/{id}/email-verification/confirmation` — confirme la vérification e-mail. */
export const confirmEmailVerification = async (id: string): Promise<UserIdentity> =>
  parseUserIdentity(
    await requireClient().post<unknown>(`/api/v1/identities/${id}/email-verification/confirmation`),
  );

// --- Contacts ---

/** Enum aligné sur `UserContactResponse.contactType`. */
export type ContactType = 'PHONE' | 'ALTERNATE_EMAIL';
const CONTACT_TYPES: readonly ContactType[] = ['PHONE', 'ALTERNATE_EMAIL'];

/** DTO aligné sur `UserContactResponse`. */
export interface UserContact {
  id: string;
  contactType: ContactType;
  contactValue: string;
  primary: boolean;
  verifiedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserContactCreateRequest`. */
export interface UserContactCreateRequest {
  contactType: ContactType;
  contactValue: string;
  primary?: boolean;
}

function parseUserContact(data: unknown): UserContact {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.contactType !== 'string' ||
    !CONTACT_TYPES.includes(record.contactType as ContactType)
  ) {
    throw new Error('Réponse Identity invalide (contact)');
  }
  return data as UserContact;
}

async function fetchJsonList<T>(path: string, parse: (item: unknown) => T): Promise<T[]> {
  const raw = await requireClient().get<unknown>(path);
  if (!Array.isArray(raw)) {
    throw new Error('Réponse Identity invalide : liste attendue');
  }
  return raw.map(parse);
}

/** `GET /api/v1/identities/me/contacts`. */
export const listMyContacts = (): Promise<UserContact[]> =>
  fetchJsonList('/api/v1/identities/me/contacts', parseUserContact);

/** `POST /api/v1/identities/me/contacts` (201). */
export const addMyContact = async (body: UserContactCreateRequest): Promise<UserContact> =>
  parseUserContact(await requireClient().post<unknown>('/api/v1/identities/me/contacts', body));

/** `DELETE /api/v1/identities/me/contacts/{contactId}` (204). */
export const deleteMyContact = async (contactId: string): Promise<void> => {
  await requireClient().delete(`/api/v1/identities/me/contacts/${contactId}`);
};

// =============================================================================
// Préférences — /api/v1/preferences
// =============================================================================

/** Niveau de visibilité aligné sur les enums du contrat. */
export type VisibilityLevel = 'PRIVATE' | 'ORGANIZATION' | 'PROJECT';
const VISIBILITY_LEVELS: readonly VisibilityLevel[] = ['PRIVATE', 'ORGANIZATION', 'PROJECT'];

/** DTO aligné sur `UserPreferencesResponse`. */
export interface UserPreferences {
  id: string;
  userId: string;
  preferredLocale?: string | null;
  notificationSettings?: Record<string, Record<string, boolean>> | null;
  notificationSyncStatus?: 'SYNCED' | 'SKIPPED_DISABLED' | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserPreferencesUpdateRequest`. */
export interface UserPreferencesUpdateRequest {
  preferredLocale?: string;
  notificationSettings?: Record<string, Record<string, boolean>>;
}

function parseUserPreferences(data: unknown): UserPreferences {
  const record = data as Record<string, unknown>;
  if (!data || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (preferences)');
  }
  return data as UserPreferences;
}

/** `GET /api/v1/preferences/me`. */
export const getMyPreferences = async (): Promise<UserPreferences> =>
  parseUserPreferences(await requireClient().get<unknown>('/api/v1/preferences/me'));

/** `PATCH /api/v1/preferences/me`. */
export const updateMyPreferences = async (
  body: UserPreferencesUpdateRequest,
): Promise<UserPreferences> =>
  parseUserPreferences(await requireClient().patch<unknown>('/api/v1/preferences/me', body));

// --- Visibilité des champs ---

/** Enum aligné sur `UserFieldVisibilityResponse.fieldKey`. */
export type VisibilityFieldKey =
  | 'PROFILE_OVERALL'
  | 'DISPLAY_NAME'
  | 'EMAIL'
  | 'PHONE_NUMBER'
  | 'CONTACTS'
  | 'BIO'
  | 'JOB_TITLE'
  | 'AVATAR'
  | 'SKILLS'
  | 'CERTIFICATIONS'
  | 'LANGUAGES'
  | 'EXPERIENCES'
  | 'EDUCATIONS'
  | 'LINKS'
  | 'AVAILABILITY'
  | 'CITY'
  | 'COUNTRY';

const VISIBILITY_FIELD_KEYS: readonly VisibilityFieldKey[] = [
  'PROFILE_OVERALL',
  'DISPLAY_NAME',
  'EMAIL',
  'PHONE_NUMBER',
  'CONTACTS',
  'BIO',
  'JOB_TITLE',
  'AVATAR',
  'SKILLS',
  'CERTIFICATIONS',
  'LANGUAGES',
  'EXPERIENCES',
  'EDUCATIONS',
  'LINKS',
  'AVAILABILITY',
  'CITY',
  'COUNTRY',
];

/** DTO aligné sur `UserFieldVisibilityResponse`. */
export interface UserFieldVisibility {
  fieldKey: VisibilityFieldKey;
  visibility: VisibilityLevel;
  defaultApplied: boolean;
  updatedAt?: string;
}

/** DTO aligné sur `VisibilityMapResponse` (GET /preferences/me/visibility). */
export interface VisibilityMap {
  userId: string;
  overallVisibility: VisibilityLevel;
  effectiveRules: Record<string, VisibilityLevel>;
  rules: UserFieldVisibility[];
}

function parseVisibilityLevel(value: unknown): value is VisibilityLevel {
  return typeof value === 'string' && VISIBILITY_LEVELS.includes(value as VisibilityLevel);
}

function parseUserFieldVisibility(data: unknown): UserFieldVisibility {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.fieldKey !== 'string' ||
    !VISIBILITY_FIELD_KEYS.includes(record.fieldKey as VisibilityFieldKey) ||
    !parseVisibilityLevel(record.visibility)
  ) {
    throw new Error('Réponse Identity invalide (fieldVisibility)');
  }
  return data as UserFieldVisibility;
}

function parseVisibilityMap(data: unknown): VisibilityMap {
  const record = data as Record<string, unknown>;
  if (!data || typeof record !== 'object' || typeof record.userId !== 'string') {
    throw new Error('Réponse Identity invalide (visibilityMap)');
  }
  return data as VisibilityMap;
}

/** `GET /api/v1/preferences/me/visibility`. */
export const getMyVisibility = async (): Promise<VisibilityMap> =>
  parseVisibilityMap(await requireClient().get<unknown>('/api/v1/preferences/me/visibility'));

/** DTO aligné sur `UserFieldVisibilityRuleRequest`. */
export interface VisibilityRuleRequest {
  fieldKey: string;
  visibility: string;
}

/** `PUT /api/v1/preferences/me/visibility` — remplacement complet des règles. */
export const replaceMyVisibility = async (rules: VisibilityRuleRequest[]): Promise<VisibilityMap> =>
  parseVisibilityMap(
    await requireClient().put<unknown>('/api/v1/preferences/me/visibility', { rules }),
  );

/** `PATCH /api/v1/preferences/me/visibility/{fieldKey}` — règle unitaire. */
export const patchMyFieldVisibility = async (
  fieldKey: VisibilityFieldKey,
  visibility: VisibilityLevel,
): Promise<UserFieldVisibility> =>
  parseUserFieldVisibility(
    await requireClient().patch<unknown>(`/api/v1/preferences/me/visibility/${fieldKey}`, {
      visibility,
    }),
  );

// =============================================================================
// Sessions — /api/v1/sessions
// =============================================================================

/** Enum aligné sur `UserSessionResponse.status`. */
export type SessionStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'UNKNOWN';
const SESSION_STATUSES: readonly SessionStatus[] = ['ACTIVE', 'EXPIRED', 'REVOKED', 'UNKNOWN'];

/** DTO aligné sur `UserSessionResponse`. */
export interface UserSession {
  id: string;
  userId: string;
  current: boolean;
  status: SessionStatus;
  clientId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  startedAt?: string | null;
  lastSeenAt?: string | null;
  endedAt?: string | null;
}

/** DTO aligné sur `SessionEventResponse`. */
export interface SessionEvent {
  id: string;
  sessionId?: string | null;
  userId?: string | null;
  eventType?: string | null;
  result?: string | null;
  source?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  occurredAt?: string | null;
}

/** DTO aligné sur `SessionRevocationResponse`. */
export interface SessionRevocation {
  userId: string;
  revokedCount: number;
  currentPreserved: boolean;
  revokedAt?: string | null;
}

function parseUserSession(data: unknown): UserSession {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.status !== 'string' ||
    !SESSION_STATUSES.includes(record.status as SessionStatus)
  ) {
    throw new Error('Réponse Identity invalide (session)');
  }
  return data as UserSession;
}

async function fetchPage<T>(
  path: string,
  params: RequestOptions['params'],
  parse: (item: unknown) => T,
): Promise<Page<T>> {
  const raw = await requireClient().get<unknown>(path, { params });
  const page = normalizePage<unknown>(raw as RawPage<unknown>);
  return { ...page, items: page.items.map(parse) };
}

const parseSession = (item: unknown): UserSession => {
  const record = item as Record<string, unknown>;
  if (
    !item ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.status !== 'string' ||
    !SESSION_STATUSES.includes(record.status as SessionStatus)
  ) {
    throw new Error('Réponse Identity invalide (session)');
  }
  return item as UserSession;
};

const parseSessionEvent = (item: unknown): SessionEvent => {
  const record = item as Record<string, unknown>;
  if (!item || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (sessionEvent)');
  }
  return item as SessionEvent;
};

export type SessionListQuery = {
  page?: number;
  size?: number;
};

export type SessionHistoryQuery = SessionListQuery & {
  from?: string;
  to?: string;
  eventType?: string;
};

/** `GET /api/v1/sessions/me` — sessions de l'utilisateur courant (paginé). */
export const listMySessions = (query: SessionListQuery = {}): Promise<Page<UserSession>> =>
  fetchPage('/api/v1/sessions/me', query, parseSession);

/** `GET /api/v1/sessions/me/current` — session courante. */
export const getMyCurrentSession = async (): Promise<UserSession> =>
  parseUserSession(await requireClient().get<unknown>('/api/v1/sessions/me/current'));

/** `GET /api/v1/sessions/me/history` — historique des événements (paginé). */
export const getMySessionHistory = (query: SessionHistoryQuery = {}): Promise<Page<SessionEvent>> =>
  fetchPage('/api/v1/sessions/me/history', query, parseSessionEvent);

/** `DELETE /api/v1/sessions/me/{sessionId}` — révoque une session (200). */
export const revokeMySession = async (sessionId: string): Promise<SessionRevocation> =>
  (await requireClient().delete<SessionRevocation>(
    `/api/v1/sessions/me/${sessionId}`,
  )) as SessionRevocation;

/** `DELETE /api/v1/sessions/me/others` — révoque toutes les autres sessions. */
export const revokeMyOtherSessions = async (): Promise<SessionRevocation> =>
  (await requireClient().delete<SessionRevocation>(
    '/api/v1/sessions/me/others',
  )) as SessionRevocation;

// =============================================================================
// Profil professionnel — /api/v1/professional
// =============================================================================

/** Enum aligné sur `VisibilityLevel` du contrat (réutilisé par le profil pro). */
export type ProfessionalVisibility = VisibilityLevel;

/** DTO aligné sur `UserProfessionalProfileResponse`. */
export interface ProfessionalProfile {
  id: string;
  userId: string;
  headline?: string | null;
  summary?: string | null;
  yearsOfExperience?: number | null;
  city?: string | null;
  country?: string | null;
  presentationPreferences?: Record<string, unknown> | null;
  visibility?: ProfessionalVisibility | null;
  skills?: UserSkill[];
  experiences?: ProfessionalExperience[];
  certifications?: Certification[];
  educations?: Education[];
  languages?: UserLanguage[];
  links?: ProfessionalLink[];
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `ProfessionalProfilePatchRequest` / `PutRequest`. */
export interface ProfessionalProfileUpdateRequest {
  headline?: string;
  summary?: string;
  yearsOfExperience?: number;
  city?: string;
  country?: string;
  presentationPreferences?: Record<string, unknown>;
  visibility?: ProfessionalVisibility;
}

function parseProfessionalProfile(data: unknown): ProfessionalProfile {
  const record = data as Record<string, unknown>;
  if (!data || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (professionalProfile)');
  }
  return data as ProfessionalProfile;
}

/** `GET /api/v1/professional/me` — profil professionnel complet. */
export const getMyProfessionalProfile = async (
  includeArchived = false,
): Promise<ProfessionalProfile> =>
  parseProfessionalProfile(
    await requireClient().get<unknown>('/api/v1/professional/me', {
      params: { includeArchived: includeArchived || undefined },
    }),
  );

/** `PATCH /api/v1/professional/me` — mise à jour partielle. */
export const patchMyProfessionalProfile = async (
  body: ProfessionalProfileUpdateRequest,
): Promise<ProfessionalProfile> =>
  parseProfessionalProfile(await requireClient().patch<unknown>('/api/v1/professional/me', body));

/** `PUT /api/v1/professional/me` — remplacement complet. */
export const putMyProfessionalProfile = async (
  body: ProfessionalProfileUpdateRequest,
): Promise<ProfessionalProfile> =>
  parseProfessionalProfile(await requireClient().put<unknown>('/api/v1/professional/me', body));

// --- Disponibilité ---

/** Enum aligné sur `UserAvailabilityResponse.status`. */
export type AvailabilityStatus = 'AVAILABLE' | 'PARTIALLY_AVAILABLE' | 'BUSY' | 'UNAVAILABLE';

/** DTO aligné sur `UserAvailabilityResponse`. */
export interface UserAvailability {
  id: string;
  status: AvailabilityStatus;
  startDate?: string | null;
  endDate?: string | null;
  allocationPercent?: number | null;
  note?: string | null;
  currentEntry: boolean;
  visibility?: ProfessionalVisibility | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserAvailabilityPutRequest`. */
export interface UserAvailabilityPutRequest {
  status: AvailabilityStatus;
  startDate: string;
  endDate?: string;
  allocationPercent?: number;
  note?: string;
  visibility?: ProfessionalVisibility;
}

function parseUserAvailability(data: unknown): UserAvailability {
  const record = data as Record<string, unknown>;
  if (!data || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (availability)');
  }
  return data as UserAvailability;
}

/** `GET /api/v1/professional/me/availability` — disponibilité courante. */
export const getMyAvailability = async (): Promise<UserAvailability> =>
  parseUserAvailability(await requireClient().get<unknown>('/api/v1/professional/me/availability'));

/** `PUT /api/v1/professional/me/availability`. */
export const putMyAvailability = async (
  body: UserAvailabilityPutRequest,
): Promise<UserAvailability> =>
  parseUserAvailability(
    await requireClient().put<unknown>('/api/v1/professional/me/availability', body),
  );

/** `GET /api/v1/professional/me/availability/history`. */
export const listMyAvailabilityHistory = (): Promise<UserAvailability[]> =>
  fetchJsonList('/api/v1/professional/me/availability/history', parseUserAvailability);

// --- Compétences ---

/** Enum aligné sur `UserSkillResponse.level`. */
export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
const SKILL_LEVELS: readonly SkillLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];

/** DTO aligné sur `UserSkillResponse`. */
export interface UserSkill {
  id: string;
  skillId?: string | null;
  skillCode?: string | null;
  skillName?: string | null;
  category?: string | null;
  customSkill: boolean;
  level: SkillLevel;
  yearsOfExperience?: number | null;
  visibility?: ProfessionalVisibility | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserSkillAddRequest`. */
export interface UserSkillAddRequest {
  skillId?: string;
  skillCode?: string;
  customSkillName?: string;
  customSkillCategory?: string;
  level: SkillLevel;
  yearsOfExperience?: number;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `UserSkillUpdateRequest`. */
export type UserSkillUpdateRequest = Partial<Omit<UserSkillAddRequest, never>> & {
  archived?: boolean;
};

function parseUserSkill(data: unknown): UserSkill {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.level !== 'string' ||
    !SKILL_LEVELS.includes(record.level as SkillLevel)
  ) {
    throw new Error('Réponse Identity invalide (skill)');
  }
  return data as UserSkill;
}

/** `GET /api/v1/professional/me/skills`. */
export const listMySkills = (includeArchived = false): Promise<UserSkill[]> =>
  fetchJsonList(
    `/api/v1/professional/me/skills${includeArchived ? '?includeArchived=true' : ''}`,
    parseUserSkill,
  );

/** `POST /api/v1/professional/me/skills`. */
export const addMySkill = async (body: UserSkillAddRequest): Promise<UserSkill> =>
  parseUserSkill(await requireClient().post<unknown>('/api/v1/professional/me/skills', body));

/** `PATCH /api/v1/professional/me/skills/{skillId}`. */
export const updateMySkill = async (
  skillId: string,
  body: UserSkillUpdateRequest,
): Promise<UserSkill> =>
  parseUserSkill(
    await requireClient().patch<unknown>(`/api/v1/professional/me/skills/${skillId}`, body),
  );

/** `DELETE /api/v1/professional/me/skills/{skillId}` (204). */
export const deleteMySkill = async (skillId: string): Promise<void> => {
  await requireClient().delete(`/api/v1/professional/me/skills/${skillId}`);
};

/** DTO aligné sur `SkillCatalogResponse`. */
export interface SkillCatalogEntry {
  id: string;
  code?: string | null;
  name?: string | null;
  category?: string | null;
  custom: boolean;
}

const parseSkillCatalogEntry = (item: unknown): SkillCatalogEntry => {
  const record = item as Record<string, unknown>;
  if (!item || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (skillCatalog)');
  }
  return item as SkillCatalogEntry;
};

/** `GET /api/v1/professional/catalog/skills`. */
export const listSkillCatalog = (): Promise<SkillCatalogEntry[]> =>
  fetchJsonList('/api/v1/professional/catalog/skills', parseSkillCatalogEntry);

// --- Liens professionnels ---

/** Enum aligné sur `UserProfessionalLinkResponse.linkType`. */
export type ProfessionalLinkType = 'WEBSITE' | 'LINKEDIN' | 'GITHUB' | 'PORTFOLIO' | 'OTHER';
const LINK_TYPES: readonly ProfessionalLinkType[] = [
  'WEBSITE',
  'LINKEDIN',
  'GITHUB',
  'PORTFOLIO',
  'OTHER',
];

/** DTO aligné sur `UserProfessionalLinkResponse`. */
export interface ProfessionalLink {
  id: string;
  linkType: ProfessionalLinkType;
  label?: string | null;
  url: string;
  visibility?: ProfessionalVisibility | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserProfessionalLinkCreateRequest`. */
export interface ProfessionalLinkCreateRequest {
  linkType: ProfessionalLinkType;
  url: string;
  label?: string;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `UserProfessionalLinkUpdateRequest`. */
export type ProfessionalLinkUpdateRequest = Partial<ProfessionalLinkCreateRequest> & {
  archived?: boolean;
};

function parseProfessionalLink(data: unknown): ProfessionalLink {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.linkType !== 'string' ||
    !LINK_TYPES.includes(record.linkType as ProfessionalLinkType)
  ) {
    throw new Error('Réponse Identity invalide (link)');
  }
  return data as ProfessionalLink;
}

/** `GET /api/v1/professional/me/links`. */
export const listMyLinks = (includeArchived = false): Promise<ProfessionalLink[]> =>
  fetchJsonList(
    `/api/v1/professional/me/links${includeArchived ? '?includeArchived=true' : ''}`,
    parseProfessionalLink,
  );

/** `POST /api/v1/professional/me/links`. */
export const addMyLink = async (body: ProfessionalLinkCreateRequest): Promise<ProfessionalLink> =>
  parseProfessionalLink(await requireClient().post<unknown>('/api/v1/professional/me/links', body));

/** `PATCH /api/v1/professional/me/links/{id}`. */
export const updateMyLink = async (
  id: string,
  body: ProfessionalLinkUpdateRequest,
): Promise<ProfessionalLink> =>
  parseProfessionalLink(
    await requireClient().patch<unknown>(`/api/v1/professional/me/links/${id}`, body),
  );

/** `DELETE /api/v1/professional/me/links/{id}` (204). */
export const deleteMyLink = async (id: string): Promise<void> => {
  await requireClient().delete(`/api/v1/professional/me/links/${id}`);
};

// --- Langues ---

/** Enum aligné sur `UserLanguageResponse.proficiency`. */
export type LanguageProficiency = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'NATIVE';
const LANGUAGE_PROFICIENCIES: readonly LanguageProficiency[] = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
  'NATIVE',
];

/** DTO aligné sur `UserLanguageResponse`. */
export interface UserLanguage {
  id: string;
  languageId?: string | null;
  isoCode?: string | null;
  languageName?: string | null;
  proficiency: LanguageProficiency;
  visibility?: ProfessionalVisibility | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserLanguageAddRequest`. */
export interface UserLanguageAddRequest {
  languageId?: string;
  isoCode?: string;
  proficiency: LanguageProficiency;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `UserLanguageUpdateRequest`. */
export type UserLanguageUpdateRequest = Partial<Omit<UserLanguageAddRequest, never>> & {
  archived?: boolean;
};

function parseUserLanguage(data: unknown): UserLanguage {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.proficiency !== 'string' ||
    !LANGUAGE_PROFICIENCIES.includes(record.proficiency as LanguageProficiency)
  ) {
    throw new Error('Réponse Identity invalide (language)');
  }
  return data as UserLanguage;
}

/** `GET /api/v1/professional/me/languages`. */
export const listMyLanguages = (includeArchived = false): Promise<UserLanguage[]> =>
  fetchJsonList(
    `/api/v1/professional/me/languages${includeArchived ? '?includeArchived=true' : ''}`,
    parseUserLanguage,
  );

/** `POST /api/v1/professional/me/languages`. */
export const addMyLanguage = async (body: UserLanguageAddRequest): Promise<UserLanguage> =>
  parseUserLanguage(await requireClient().post<unknown>('/api/v1/professional/me/languages', body));

/** `PATCH /api/v1/professional/me/languages/{languageId}`. */
export const updateMyLanguage = async (
  languageId: string,
  body: UserLanguageUpdateRequest,
): Promise<UserLanguage> =>
  parseUserLanguage(
    await requireClient().patch<unknown>(`/api/v1/professional/me/languages/${languageId}`, body),
  );

/** `DELETE /api/v1/professional/me/languages/{languageId}` (204). */
export const deleteMyLanguage = async (languageId: string): Promise<void> => {
  await requireClient().delete(`/api/v1/professional/me/languages/${languageId}`);
};

/** DTO aligné sur `LanguageCatalogResponse`. */
export interface LanguageCatalogEntry {
  id: string;
  isoCode?: string | null;
  name?: string | null;
}

const parseLanguageCatalogEntry = (item: unknown): LanguageCatalogEntry => {
  const record = item as Record<string, unknown>;
  if (!item || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (languageCatalog)');
  }
  return item as LanguageCatalogEntry;
};

/** `GET /api/v1/professional/catalog/languages`. */
export const listLanguageCatalog = (): Promise<LanguageCatalogEntry[]> =>
  fetchJsonList('/api/v1/professional/catalog/languages', parseLanguageCatalogEntry);

// --- Expériences professionnelles ---

/** DTO aligné sur `UserProfessionalExperienceResponse`. */
export interface ProfessionalExperience {
  id: string;
  employer: string;
  jobTitle: string;
  startDate?: string | null;
  endDate?: string | null;
  currentRole: boolean;
  description?: string | null;
  location?: string | null;
  visibility?: ProfessionalVisibility | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserProfessionalExperienceCreateRequest`. */
export interface ProfessionalExperienceCreateRequest {
  employer: string;
  jobTitle: string;
  startDate: string;
  endDate?: string;
  currentRole?: boolean;
  description?: string;
  location?: string;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `UserProfessionalExperienceUpdateRequest`. */
export type ProfessionalExperienceUpdateRequest = Partial<ProfessionalExperienceCreateRequest> & {
  archived?: boolean;
};

function parseProfessionalExperience(data: unknown): ProfessionalExperience {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.employer !== 'string'
  ) {
    throw new Error('Réponse Identity invalide (experience)');
  }
  return data as ProfessionalExperience;
}

/** `GET /api/v1/professional/me/experiences`. */
export const listMyExperiences = (includeArchived = false): Promise<ProfessionalExperience[]> =>
  fetchJsonList(
    `/api/v1/professional/me/experiences${includeArchived ? '?includeArchived=true' : ''}`,
    parseProfessionalExperience,
  );

/** `POST /api/v1/professional/me/experiences`. */
export const addMyExperience = async (
  body: ProfessionalExperienceCreateRequest,
): Promise<ProfessionalExperience> =>
  parseProfessionalExperience(
    await requireClient().post<unknown>('/api/v1/professional/me/experiences', body),
  );

/** `PATCH /api/v1/professional/me/experiences/{id}`. */
export const updateMyExperience = async (
  id: string,
  body: ProfessionalExperienceUpdateRequest,
): Promise<ProfessionalExperience> =>
  parseProfessionalExperience(
    await requireClient().patch<unknown>(`/api/v1/professional/me/experiences/${id}`, body),
  );

/** `DELETE /api/v1/professional/me/experiences/{id}` (204). */
export const deleteMyExperience = async (id: string): Promise<void> => {
  await requireClient().delete(`/api/v1/professional/me/experiences/${id}`);
};

// --- Éducations ---

/** Enum aligné sur `UserEducationResponse.status`. */
export type EducationStatus = 'COMPLETED' | 'IN_PROGRESS' | 'INCOMPLETE';
const EDUCATION_STATUSES: readonly EducationStatus[] = ['COMPLETED', 'IN_PROGRESS', 'INCOMPLETE'];

/** DTO aligné sur `UserEducationResponse`. */
export interface Education {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status: EducationStatus;
  visibility?: ProfessionalVisibility | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `UserEducationCreateRequest`. */
export interface EducationCreateRequest {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate: string;
  endDate?: string;
  status: EducationStatus;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `UserEducationUpdateRequest`. */
export type EducationUpdateRequest = Partial<EducationCreateRequest> & {
  archived?: boolean;
};

function parseEducation(data: unknown): Education {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    typeof record.status !== 'string' ||
    !EDUCATION_STATUSES.includes(record.status as EducationStatus)
  ) {
    throw new Error('Réponse Identity invalide (education)');
  }
  return data as Education;
}

/** `GET /api/v1/professional/me/educations`. */
export const listMyEducations = (includeArchived = false): Promise<Education[]> =>
  fetchJsonList(
    `/api/v1/professional/me/educations${includeArchived ? '?includeArchived=true' : ''}`,
    parseEducation,
  );

/** `POST /api/v1/professional/me/educations`. */
export const addMyEducation = async (body: EducationCreateRequest): Promise<Education> =>
  parseEducation(await requireClient().post<unknown>('/api/v1/professional/me/educations', body));

/** `PATCH /api/v1/professional/me/educations/{id}`. */
export const updateMyEducation = async (
  id: string,
  body: EducationUpdateRequest,
): Promise<Education> =>
  parseEducation(
    await requireClient().patch<unknown>(`/api/v1/professional/me/educations/${id}`, body),
  );

/** `DELETE /api/v1/professional/me/educations/{id}` (204). */
export const deleteMyEducation = async (id: string): Promise<void> => {
  await requireClient().delete(`/api/v1/professional/me/educations/${id}`);
};

// --- Certifications ---

/** Enum aligné sur `CertificationResponse.verificationStatus`. */
export type CertificationVerificationStatus =
  | 'DECLARED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'EXPIRED';

const CERTIFICATION_STATUSES: readonly CertificationVerificationStatus[] = [
  'DECLARED',
  'PENDING_VERIFICATION',
  'VERIFIED',
  'REJECTED',
  'EXPIRED',
];

/** DTO aligné sur `CertificationResponse`. */
export interface Certification {
  id: string;
  name: string;
  issuingOrganization?: string | null;
  credentialReference?: string | null;
  obtainedAt?: string | null;
  expiresAt?: string | null;
  verificationStatus?: CertificationVerificationStatus | null;
  verified: boolean;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  proofFileId?: string | null;
  visibility?: ProfessionalVisibility | null;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `CertificationCreateRequest`. */
export interface CertificationCreateRequest {
  name: string;
  issuingOrganization: string;
  credentialReference?: string;
  obtainedAt: string;
  expiresAt?: string;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `CertificationUpdateRequest`. */
export type CertificationUpdateRequest = Partial<Omit<CertificationCreateRequest, never>> & {
  archived?: boolean;
};

/** DTO aligné sur `CertificationVerificationRequest` (admin). */
export interface CertificationVerificationRequest {
  verificationStatus: CertificationVerificationStatus;
  comment?: string;
}

function parseCertification(data: unknown): Certification {
  const record = data as Record<string, unknown>;
  if (
    !data ||
    typeof record !== 'object' ||
    typeof record.id !== 'string' ||
    (record.verificationStatus != null &&
      (typeof record.verificationStatus !== 'string' ||
        !CERTIFICATION_STATUSES.includes(
          record.verificationStatus as CertificationVerificationStatus,
        )))
  ) {
    throw new Error('Réponse Identity invalide (certification)');
  }
  return data as Certification;
}

/** `GET /api/v1/professional/me/certifications`. */
export const listMyCertifications = (includeArchived = false): Promise<Certification[]> =>
  fetchJsonList(
    `/api/v1/professional/me/certifications${includeArchived ? '?includeArchived=true' : ''}`,
    parseCertification,
  );

/** `POST /api/v1/professional/me/certifications`. */
export const addMyCertification = async (
  body: CertificationCreateRequest,
): Promise<Certification> =>
  parseCertification(
    await requireClient().post<unknown>('/api/v1/professional/me/certifications', body),
  );

/** `PATCH /api/v1/professional/me/certifications/{id}`. */
export const updateMyCertification = async (
  id: string,
  body: CertificationUpdateRequest,
): Promise<Certification> =>
  parseCertification(
    await requireClient().patch<unknown>(`/api/v1/professional/me/certifications/${id}`, body),
  );

/** `DELETE /api/v1/professional/me/certifications/{id}` (204). */
export const deleteMyCertification = async (id: string): Promise<void> => {
  await requireClient().delete(`/api/v1/professional/me/certifications/${id}`);
};

// =============================================================================
// Fichiers de profil — /api/v1/profile-files (métadonnées + téléchargement)
// =============================================================================

/** Enum aligné sur `ProfileFileResponse.category`. */
export type ProfileFileCategory =
  | 'AVATAR'
  | 'CERTIFICATION_PROOF'
  | 'EDUCATION_PROOF'
  | 'RESUME'
  | 'OTHER';

/** Enum aligné sur `ProfileFileResponse.status`. */
export type ProfileFileStatus =
  | 'INITIATED'
  | 'UPLOADED'
  | 'VERIFIED'
  | 'AVAILABLE'
  | 'REJECTED'
  | 'DELETED'
  | 'FAILED';

/** DTO aligné sur `ProfileFileResponse`. */
export interface ProfileFile {
  id: string;
  userId: string;
  category: ProfileFileCategory;
  originalFileName?: string | null;
  contentType?: string | null;
  sizeBytes?: number | null;
  checksum?: string | null;
  status: ProfileFileStatus;
  visibility?: ProfessionalVisibility | null;
  createdAt: string;
  updatedAt: string;
}

/** DTO aligné sur `ProfileFileUploadInitRequest`. */
export interface ProfileFileUploadInitRequest {
  category: ProfileFileCategory;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  visibility?: ProfessionalVisibility;
}

/** DTO aligné sur `ProfileFileUploadInitResponse`. */
export interface ProfileFileUploadInit {
  file: ProfileFile;
  uploadUrl: string;
  uploadExpiresAt?: string | null;
  requiredHeaders?: Record<string, string> | null;
}

/** DTO aligné sur `ProfileFileDownloadResponse`. */
export interface ProfileFileDownload {
  fileId: string;
  originalFileName?: string | null;
  contentType?: string | null;
  sizeBytes?: number | null;
  downloadUrl: string;
  expiresAt?: string | null;
}

function parseProfileFile(data: unknown): ProfileFile {
  const record = data as Record<string, unknown>;
  if (!data || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (profileFile)');
  }
  return data as ProfileFile;
}

export type ProfileFileListQuery = {
  category?: ProfileFileCategory;
  page?: number;
  size?: number;
};

/** `GET /api/v1/profile-files/me` — fichiers du titulaire (paginé). */
export const listMyFiles = (query: ProfileFileListQuery = {}): Promise<Page<ProfileFile>> =>
  fetchPage('/api/v1/profile-files/me', query, parseProfileFile);

/** `GET /api/v1/profile-files/{fileId}` — métadonnées d'un fichier. */
export const getMyFile = async (fileId: string): Promise<ProfileFile> =>
  parseProfileFile(await requireClient().get<unknown>(`/api/v1/profile-files/${fileId}`));

/** `DELETE /api/v1/profile-files/{fileId}` (204). */
export const deleteMyFile = async (fileId: string): Promise<void> => {
  await requireClient().delete(`/api/v1/profile-files/${fileId}`);
};

/** `GET /api/v1/profile-files/{fileId}/download` — URL de téléchargement présignée. */
export const getMyFileDownload = async (fileId: string): Promise<ProfileFileDownload> =>
  (await requireClient().get<ProfileFileDownload>(
    `/api/v1/profile-files/${fileId}/download`,
  )) as ProfileFileDownload;

/**
 * `POST /api/v1/profile-files/uploads` (201) — initie un upload présigné.
 * L'envoi effectif du binaire se fait ensuite en PUT vers `uploadUrl`
 * avec `requiredHeaders` (hors client Identity).
 */
export const initiateFileUpload = async (
  body: ProfileFileUploadInitRequest,
  idempotencyKey?: string,
): Promise<ProfileFileUploadInit> =>
  (await requireClient().post<ProfileFileUploadInit>(
    '/api/v1/profile-files/uploads',
    body,
    idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
  )) as ProfileFileUploadInit;

/** `POST /api/v1/profile-files/{fileId}/complete` — finalise l'upload. */
export const completeFileUpload = async (
  fileId: string,
  expectedChecksum?: string,
): Promise<ProfileFile> =>
  parseProfileFile(
    await requireClient().post<unknown>(`/api/v1/profile-files/${fileId}/complete`, {
      expectedChecksum,
    }),
  );

// =============================================================================
// Annuaire — /api/v1/directory (lecture, filtrée par visibilité)
// =============================================================================

/** DTO aligné sur `DirectoryUserSummaryResponse`. */
export interface DirectoryUserSummary {
  userId: string;
  firstName?: string | null;
  lastName?: string | null;
  status?: AccountLifecycleStatus | null;
  email?: string | null;
  headline?: string | null;
  city?: string | null;
  country?: string | null;
  avatarFileId?: string | null;
  availabilityStatus?: AvailabilityStatus | null;
  visibleSkillCodes?: string[];
  visibleLanguageIsoCodes?: string[];
  verifiedCertificationPresent: boolean;
}

/** DTO aligné sur `DirectoryUserProfileResponse`. */
export interface DirectoryUserProfile {
  userId: string;
  firstName?: string | null;
  lastName?: string | null;
  status?: AccountLifecycleStatus | null;
  email?: string | null;
  phoneNumber?: string | null;
  avatarFileId?: string | null;
  professionalProfile?: ProfessionalProfile | null;
  partialDueToDependencyDegradation: boolean;
}

/** DTO aligné sur `DirectoryProfessionalProfileResponse`. */
export interface DirectoryProfessionalProfile {
  userId: string;
  headline?: string | null;
  summary?: string | null;
  yearsOfExperience?: number | null;
  city?: string | null;
  country?: string | null;
  currentAvailability?: UserAvailability | null;
  skills?: UserSkill[];
  experiences?: ProfessionalExperience[];
  certifications?: Certification[];
  educations?: Education[];
  languages?: UserLanguage[];
  links?: ProfessionalLink[];
  partialDueToDependencyDegradation: boolean;
}

export type DirectorySearchQuery = {
  q?: string;
  email?: string;
  skills?: string[];
  languages?: string[];
  certification?: string;
  education?: string;
  availability?: AvailabilityStatus;
  organizationId?: string;
  projectId?: string;
  includeInactive?: boolean;
  page?: number;
  size?: number;
  sort?: string;
};

const parseDirectoryUserSummary = (item: unknown): DirectoryUserSummary => {
  const record = item as Record<string, unknown>;
  if (!item || typeof record !== 'object' || typeof record.userId !== 'string') {
    throw new Error('Réponse Identity invalide (directoryUser)');
  }
  return item as DirectoryUserSummary;
};

/** `GET /api/v1/directory/users` — recherche d'utilisateurs (paginée, visibilité appliquée). */
export const searchDirectoryUsers = (
  query: DirectorySearchQuery = {},
): Promise<Page<DirectoryUserSummary>> =>
  fetchPage('/api/v1/directory/users', query, parseDirectoryUserSummary);

/** `GET /api/v1/directory/users/{userId}` — profil complet visible. */
export const getDirectoryUserProfile = async (
  userId: string,
  scope: { organizationId?: string; projectId?: string } = {},
): Promise<DirectoryUserProfile> =>
  (await requireClient().get<DirectoryUserProfile>(`/api/v1/directory/users/${userId}`, {
    params: scope,
  })) as DirectoryUserProfile;

/** `GET /api/v1/directory/users/{userId}/professional-profile`. */
export const getDirectoryProfessionalProfile = async (
  userId: string,
  scope: { organizationId?: string; projectId?: string } = {},
): Promise<DirectoryProfessionalProfile> =>
  (await requireClient().get<DirectoryProfessionalProfile>(
    `/api/v1/directory/users/${userId}/professional-profile`,
    { params: scope },
  )) as DirectoryProfessionalProfile;

// =============================================================================
// Administration — /api/v1/admin (lecture + cycle de vie ; réservé ADMIN)
// =============================================================================

/** DTO aligné sur `AccountLifecycleActionRequest`. */
export interface AccountLifecycleActionRequest {
  reason?: string;
}

export type AdminIdentityListQuery = {
  status?: AccountLifecycleStatus;
  accountType?: AccountType;
  email?: string;
  page?: number;
  size?: number;
  sort?: string;
};

/** `GET /api/v1/admin/identities` — liste administrative (paginée). */
export const listAdminIdentities = (
  query: AdminIdentityListQuery = {},
): Promise<Page<UserIdentity>> => fetchPage('/api/v1/admin/identities', query, parseUserIdentity);

/** `POST /api/v1/admin/identities/{id}/suspension`. */
export const suspendIdentity = async (
  id: string,
  body: AccountLifecycleActionRequest = {},
): Promise<UserIdentity> =>
  parseUserIdentity(
    await requireClient().post<unknown>(`/api/v1/admin/identities/${id}/suspension`, body),
  );

/** `POST /api/v1/admin/identities/{id}/reactivation`. */
export const reactivateIdentity = async (
  id: string,
  body: AccountLifecycleActionRequest = {},
): Promise<UserIdentity> =>
  parseUserIdentity(
    await requireClient().post<unknown>(`/api/v1/admin/identities/${id}/reactivation`, body),
  );

/** `POST /api/v1/admin/identities/{id}/disable`. */
export const disableIdentity = async (
  id: string,
  body: AccountLifecycleActionRequest = {},
): Promise<UserIdentity> =>
  parseUserIdentity(
    await requireClient().post<unknown>(`/api/v1/admin/identities/${id}/disable`, body),
  );

/** `DELETE /api/v1/admin/identities/{id}` — suppression logique (soft delete). */
export const softDeleteIdentity = async (
  id: string,
  body: AccountLifecycleActionRequest = {},
): Promise<UserIdentity> =>
  parseUserIdentity(
    await requireClient().delete<unknown>(`/api/v1/admin/identities/${id}`, { body }),
  );

// --- Opérations de compte (admin) ---

/** Enum aligné sur `AccountOperationResponse.operationType`. */
export type AccountOperationType =
  | 'CREATE_IDENTITY'
  | 'LINK_KEYCLOAK'
  | 'VERIFY_EMAIL_SYNC'
  | 'CHANGE_EMAIL'
  | 'REVOKE_SESSIONS'
  | 'DISABLE_KEYCLOAK'
  | 'ENABLE_KEYCLOAK'
  | 'FILE_UPLOAD_INIT'
  | 'FILE_DELETE';

/** Enum aligné sur `AccountOperationResponse.status`. */
export type AccountOperationStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

/** DTO aligné sur `AccountOperationResponse`. */
export interface AccountOperation {
  id: string;
  userId?: string | null;
  operationType?: AccountOperationType | null;
  targetSystem?: string | null;
  targetStatus?: AccountLifecycleStatus | null;
  status: AccountOperationStatus;
  attemptCount?: number | null;
  idempotencyKey?: string | null;
  correlationId?: string | null;
  lastErrorCode?: string | null;
  lastErrorMessage?: string | null;
  createdAt: string;
  updatedAt: string;
  nextRetryAt?: string | null;
  completedAt?: string | null;
}

function parseAccountOperation(data: unknown): AccountOperation {
  const record = data as Record<string, unknown>;
  if (!data || typeof record !== 'object' || typeof record.id !== 'string') {
    throw new Error('Réponse Identity invalide (accountOperation)');
  }
  return data as AccountOperation;
}

export type AdminOperationListQuery = {
  status?: AccountOperationStatus;
  operationType?: AccountOperationType;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
  sort?: string;
};

/** `GET /api/v1/admin/account-operations` — opérations interservices (paginé). */
export const listAccountOperations = (
  query: AdminOperationListQuery = {},
): Promise<Page<AccountOperation>> =>
  fetchPage('/api/v1/admin/account-operations', query, parseAccountOperation);

/** `POST /api/v1/admin/account-operations/{id}/retry` — relance une opération échouée. */
export const retryAccountOperation = async (id: string): Promise<AccountOperation> =>
  parseAccountOperation(
    await requireClient().post<unknown>(`/api/v1/admin/account-operations/${id}/retry`),
  );

// --- Sessions admin ---

/** `GET /api/v1/sessions/users/{userId}` — sessions d'un utilisateur (admin, paginé). */
export const listUserSessionsForAdmin = (
  userId: string,
  query: SessionListQuery = {},
): Promise<Page<UserSession>> => fetchPage(`/api/v1/sessions/users/${userId}`, query, parseSession);

/** `DELETE /api/v1/sessions/users/{userId}` — révoque toutes les sessions d'un utilisateur. */
export const revokeAllUserSessionsForAdmin = async (userId: string): Promise<SessionRevocation> =>
  (await requireClient().delete<SessionRevocation>(
    `/api/v1/sessions/users/${userId}`,
  )) as SessionRevocation;

/** `DELETE /api/v1/sessions/users/{userId}/{sessionId}` — révoque une session (admin). */
export const revokeUserSessionForAdmin = async (
  userId: string,
  sessionId: string,
): Promise<SessionRevocation> =>
  (await requireClient().delete<SessionRevocation>(
    `/api/v1/sessions/users/${userId}/${sessionId}`,
  )) as SessionRevocation;

/** `GET /api/v1/sessions/users/{userId}/history` — historique (admin, paginé). */
export const getUserSessionHistoryForAdmin = (
  userId: string,
  query: SessionHistoryQuery = {},
): Promise<Page<SessionEvent>> =>
  fetchPage(`/api/v1/sessions/users/${userId}/history`, query, parseSessionEvent);

// --- Fichiers admin ---

/** `GET /api/v1/profile-files/users/{userId}` — fichiers d'un utilisateur (admin, paginé). */
export const listUserFilesForAdmin = (
  userId: string,
  query: ProfileFileListQuery = {},
): Promise<Page<ProfileFile>> =>
  fetchPage(`/api/v1/profile-files/users/${userId}`, query, parseProfileFile);

/** `DELETE /api/v1/profile-files/users/{userId}/{fileId}` — suppression admin (204). */
export const deleteUserFileForAdmin = async (userId: string, fileId: string): Promise<void> => {
  await requireClient().delete(`/api/v1/profile-files/users/${userId}/${fileId}`);
};

// --- Préférences admin ---

/** DTO aligné sur `UserPreferencesAdminViewResponse`. */
export interface AdminPreferencesView {
  preferences: UserPreferences;
  visibility: VisibilityMap;
}

/** `GET /api/v1/preferences/users/{userId}` — préférences + visibilité (admin). */
export const getUserPreferencesForAdmin = async (userId: string): Promise<AdminPreferencesView> =>
  (await requireClient().get<AdminPreferencesView>(
    `/api/v1/preferences/users/${userId}`,
  )) as AdminPreferencesView;

// --- Vérification de certification (admin) ---

/** `POST /api/v1/professional/users/{userId}/certifications/{certificationId}/verification`. */
export const verifyUserCertification = async (
  userId: string,
  certificationId: string,
  body: CertificationVerificationRequest,
): Promise<Certification> =>
  parseCertification(
    await requireClient().post<unknown>(
      `/api/v1/professional/users/${userId}/certifications/${certificationId}/verification`,
      body,
    ),
  );

// =============================================================================
// Demande d'accès — contrat NON confirmé (OI-7), conservé tel quel.
// =============================================================================

export interface AccessRequestPayload {
  email: string;
  message?: string;
}

export interface AccessRequestReceipt {
  id: string;
}

export interface AccessRequestGateway {
  submit(payload: AccessRequestPayload): Promise<AccessRequestReceipt>;
}

const unconfirmedAccessRequestGateway: AccessRequestGateway = {
  submit: () => Promise.reject(new Error('Contrat « demande d’accès » non confirmé (OI-7)')),
};

export const submitAccessRequest = (payload: AccessRequestPayload): Promise<AccessRequestReceipt> =>
  unconfirmedAccessRequestGateway.submit(payload);
