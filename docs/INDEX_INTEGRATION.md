# INDEX_INTEGRATION — Intégration du frontend ASPEN aux 3 API backend

> Livrable de l'**ÉTAPE 0** du protocole `docs/PROMPT_INTEGRATION_FRONTEND_BACKEND.md`.
> Statut : **à valider avant l'étape 1 (configuration)**. Aucun code n'a été modifié.
> Date : 2026-12-10.

## 0. Méthode et sources inspectées

| Source                                                                                                                                                         | Usage                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `docs/PRD_ASPEN_Integration_Backend_Frontend_v1_0.md` (PRD-ASPEN-FE-BE-001)                                                                                    | Exigences FE-BE-001 → 015, périmètre, décisions de cohérence (§ « Décision de cohérence d'authentification ») |
| `docs/Bonnes pratiques de développement frontend.md` (guide BP)                                                                                                | Règles BP-xx (voir `docs/index/rules-dev.md`)                                                                 |
| `docs/Sécurité côté frontend.md` (guide SEC)                                                                                                                   | Règles SEC-xx (voir `docs/index/rules-security.md`)                                                           |
| `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md`, `docs/PRD_ASPEN_Integration_Keycloak_Frontend_v1_0.md`, `docs/index/decisions-and-conflicts.md` | Décisions d'architecture antérieures (C-01…C-15, OPEN-01…12, Q-01…Q-11)                                       |
| `src/services/**`, `src/providers/AuthProvider.tsx`, `src/auth/**`, `.env`, `.env.example`, `src/routes/**`, `src/features/**`                                 | État réel du frontend                                                                                         |
| `c:\Users\LENOVO T14S\Desktop\identity-service`                                                                                                                | Backend Identity (lecture seule)                                                                              |
| `c:\Users\LENOVO T14S\Desktop\securirty-service`                                                                                                               | Backend Security (lecture seule — noter la faute de frappe du dossier)                                        |
| `c:\Users\LENOVO T14S\Desktop\project-management-service`                                                                                                      | Backend Project Management (lecture seule)                                                                    |

Conventions de nommage des services : **Identity** = `identity-service`, **Security** = `securirty-service` (dossier) / `security_service` (package), **PM** = `project-management-service`.

---

## 1. Exigences FE-BE-001 → 015 et règles applicables

Toutes les exigences sont priorité **Must**. Colonne « Règles » = règles des guides BP/SEC (IDs de l'index frontend) + règles AGENTS.md applicables.

| ID            | Exigence (résumé)                                                                                                                 | Règles applicables                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **FE-BE-001** | URL de base indépendante par service via `VITE_IDENTITY_API_BASE_URL`, `VITE_SECURITY_API_BASE_URL`, `VITE_PROJECT_API_BASE_URL`. | SEC-37 (les `VITE_*` sont **publiques**, aucun secret) ; BP-23 (client HTTP centralisé) ; AGENTS 2 ; guide SEC §14 |
| **FE-BE-002** | Utiliser les clients HTTP existants ; aucun `fetch` ad hoc dans les pages métier.                                                 | BP-24 (fonctions typées par ressource, pas de `fetch` dispersé) ; BP-23 ; AGENTS 6 ; guide BP §6                   |
| **FE-BE-003** | Joindre le **Bearer token** courant, fourni par le mécanisme d'auth centralisé.                                                   | SEC-18/SEC-19 ; BP-23 ; guide SEC §5.3 ; AGENTS 3                                                                  |
| **FE-BE-004** | Transmettre un `X-Correlation-ID` cohérent.                                                                                       | guide SEC §15 ; BP-31 (contexte d'observabilité) ; AGENTS 14                                                       |
| **FE-BE-005** | Respecter les contrats OpenAPI ; **aucun endpoint TODO validé sans confirmation**.                                                | BP-29/B-08 (valider à la frontière) ; AGENTS 13 ; guide BP §6                                                      |
| **FE-BE-006** | Mapper les DTO backend vers des types TS explicites (enums de statut inclus).                                                     | BP-06/BP-07/BP-08 ; BP-29 ; SEC-19 ; AGENTS 5                                                                      |
| **FE-BE-007** | Gestion uniforme 400/401/403/404/409/422/429/5xx, en conservant code fonctionnel + traceId/correlationId.                         | BP-31 ; BP-32 ; SEC-40 ; AGENTS 6/14                                                                               |
| **FE-BE-008** | En cas de 401 : **une seule** stratégie de renouvellement/reconnexion, sans boucle.                                               | SEC-16 ; SEC-21 ; guide SEC §5.3 ; décision C-12                                                                   |
| **FE-BE-009** | Retry automatique **uniquement** sur requêtes idempotentes (GET) ; jamais POST/PATCH/DELETE.                                      | BP-26 ; guide BP §6 ; AGENTS 6                                                                                     |
| **FE-BE-010** | Afficher les refus 403 sans contournement côté interface.                                                                         | SEC-02 ; BP-31/BP-32 ; AGENTS 1 ; guide SEC §1                                                                     |
| **FE-BE-011** | Étas **chargement / vide / succès / erreur / indisponibilité** sur chaque écran connecté.                                         | BP-25 ; BP-09 (unions discriminées) ; AUR-022 ; AGENTS 7                                                           |
| **FE-BE-012** | Pagination/tri/filtres selon les contrats backend réels (pas de supposition).                                                     | BP-28 ; BP-21 ; AGENTS 17 ; guide BP §6                                                                            |
| **FE-BE-013** | Jamais d'accès direct aux bases de données depuis le frontend.                                                                    | SEC-01 ; SEC-02 ; AGENTS 1                                                                                         |
| **FE-BE-014** | Aucun secret serveur dans les variables `VITE_`/le bundle.                                                                        | SEC-03 ; SEC-37 ; SEC-38 ; AGENTS 2 ; guide SEC §14                                                                |
| **FE-BE-015** | Tester les parcours métier principaux en intégration (MSW) et E2E (Playwright).                                                   | BP-56 ; BP-58 ; BP-59 ; SEC-16 ; AGENTS 19                                                                         |

### État du frontend vis-à-vis de ces exigences (constat)

| Exigence  | État actuel                                                                                                                                                                                            | Reste à faire                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| FE-BE-001 | Partiel : les 3 `VITE_*_API_BASE_URL` sont lues par les clients mais **absentes** de `.env`/`.env.example` (commentées) → `identity/security/projectManagement` = `null`.                              | Définir les 3 URLs + `.env.example` (étape 2).                    |
| FE-BE-002 | Fait : aucun `fetch` dans les pages ; 3 clients + client HTTP commun. Pages métier = placeholders.                                                                                                     | Raccorder les écrans (étape 7).                                   |
| FE-BE-003 | Fait : `src/services/http/client.ts` ajoute `Authorization: Bearer` via `setAccessTokenProvider` enregistré par `AuthProvider`.                                                                        | —                                                                 |
| FE-BE-004 | Fait : `X-Correlation-ID` généré par `crypto.randomUUID()`. **À aligner** : les backends attendent/corrigent le cas `X-Correlation-Id` (HTTP insensible à la casse → OK, à valider en CORS).           | Vérifier CORS/headers (étape 3).                                  |
| FE-BE-005 | Partiel : chemins Identity (Lot 4), Security lecture (Lot 5) et **PM Organisations + Projets/WBS + Planification + Ressources (Lot 6)** **confirmés** ; reste `POST /access-requests` **sans contrat** (OI-7) et le reste du client PM (Finance→Reporting).                            | Confirmer le chemin « access-request » + compléter PM (modules restants, étape 6). |
| FE-BE-006 | Partiel : DTO Identity (`UserIdentity`), Security (`Role`/`Permission`/`Assignment`/`RolePermissions`/`SubjectEffectiveRights`) et **PM** (`Organization*`, `Project`/`ProjectMembership`/`WorkItem`/`Milestone`, `Calendar`/`CalendarException`/`Constraint`/`Dependency`/`Baseline`, `Resource`/`ResourceAssignment`/`LoadConflict`/`OverloadException`) alignés sur les records réels ; reste DTO PM des autres modules + écritures admin Security. | Mapper les DTO PM restants (étape 6).                              |
| FE-BE-007 | Partiel : `ApiError` mappe `code`+`message`, mais le `traceId`/`correlationId` n'est pas exposé uniformément (3 formes d'erreur différentes, §2.4).                                                    | Normaliser l'erreur (étape 3).                                    |
| FE-BE-008 | Fait : `notifyUnauthorized()` → handler unique (re-login SSO **ou** retour formulaire, sans boucle) via `authMode`.                                                                                    | —                                                                 |
| FE-BE-009 | Fait : retry borné (max 2, backoff 300 ms) **uniquement** `method === 'GET'`.                                                                                                                          | —                                                                 |
| FE-BE-010 | À faire : pas d'écran 403 dédié branché sur les clients (page `PageForbidden` existe).                                                                                                                 | Raccorder (étape 7).                                              |
| FE-BE-011 | Partiel : `FeedbackState` + `ModulePlaceholder` existent ; états non branchés sur appels réels.                                                                                                        | Étape 7.                                                          |
| FE-BE-012 | À faire : aucun écran ne consomme encore de collection paginée.                                                                                                                                        | Étapes 6-7.                                                       |
| FE-BE-013 | Fait (aucun accès BDD).                                                                                                                                                                                | —                                                                 |
| FE-BE-014 | Fait : aucune variable `VITE_*` ne contient de secret.                                                                                                                                                 | Re-vérifier à chaque ajout.                                       |
| FE-BE-015 | Partiel : tests unitaires du client HTTP + `smoke`/`oidc` E2E ; pas de MSW ni d'E2E métier.                                                                                                            | Étape 9.                                                          |

---

## 2. Inventaire RÉEL des endpoints (extrait des contrôleurs/OpenAPI, en lecture seule)

Tous les contrôleurs des 3 services sont préfixés **`/api/v1`** et exigent l'authentification (JWT Resource Server), sauf les chemins publics listés ci-dessous.

### 2.1 Identity Service (`identity-service`)

- Préfixe global : **`/api/v1`** (pas de context-path). Port par défaut `8080`.
- OpenAPI : titre `ASPEN Identity Service API`, security scheme `bearerAuth`, docs `/api-docs`, Swagger `/swagger-ui.html` (public si `aspen.security.swagger-public=true`).

**Identity (profil courant + contacts)**
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| GET | `/api/v1/identities/me` | — | `UserIdentityResponse` | authentifié |
| PATCH | `/api/v1/identities/me` | `UserIdentityUpdateRequest` | `UserIdentityResponse` | authentifié |
| GET | `/api/v1/identities/{id}` | path `id` (UUID) | `UserIdentityResponse` | `@PreAuthorize` `USER_READ` (ressource `{id}`) |
| GET | `/api/v1/identities/me/contacts` | — | `List<UserContactResponse>` | authentifié |
| POST | `/api/v1/identities/me/contacts` | `UserContactCreateRequest` | `UserContactResponse` (201) | authentifié |
| DELETE | `/api/v1/identities/me/contacts/{contactId}` | path `contactId` | — (204) | authentifié |

`UserIdentityResponse` = `{ id, email, pendingEmail, emailVerified, firstName, lastName, phoneNumber, status: AccountStatus, accountType, createdAt, updatedAt, operationId }`.

**Admin — identités / cycle de vie / opérations**
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| GET | `/api/v1/admin/identities` | query `status`, `accountType`, `email`, `page`, `size`, `sort` | `PageResponse<UserIdentityResponse>` | `USER_LIST` |
| POST | `/api/v1/admin/identities/{id}/suspension` | `AccountLifecycleActionRequest?`, header `Idempotency-Key` | `UserIdentityResponse` | `USER_SUSPEND` |
| POST | `/api/v1/admin/identities/{id}/reactivation` | `AccountLifecycleActionRequest?` | `UserIdentityResponse` | `USER_ENABLE` |
| POST | `/api/v1/admin/identities/{id}/disable` | `AccountLifecycleActionRequest?` | `UserIdentityResponse` | `USER_DISABLE` |
| DELETE | `/api/v1/admin/identities/{id}` | `AccountLifecycleActionRequest?` | `UserIdentityResponse` | `USER_DELETE` |
| POST | `/api/v1/identities` | `UserIdentityCreateRequest`, `Idempotency-Key?` | `UserIdentityResponse` (201) | `USER_CREATE` |
| POST | `/api/v1/identities/{id}/email-verification/confirmation` | — | `UserIdentityResponse` | `USER_ENABLE` |
| PATCH | `/api/v1/identities/me/email` | `UserIdentityEmailChangeRequest` | `UserIdentityResponse` | authentifié |
| POST | `/api/v1/identities/me/email/confirmation` | — | `UserIdentityResponse` | authentifié |
| GET | `/api/v1/admin/account-operations` | query `status`, `operationType`, `from`, `to`, `page`, `size`, `sort` | `PageResponse<AccountOperationResponse>` | `ACCOUNT_OPERATION_READ` |
| POST | `/api/v1/admin/account-operations/{id}/retry` | — | `AccountOperationResponse` | `ACCOUNT_OPERATION_RETRY` |

**Directory**
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| GET | `/api/v1/directory/users` | query `q`, `email`, `skills[]`, `languages[]`, `certification`, `education`, `availability`, `organizationId`, `projectId`, `includeInactive`, `page`, `size`, `sort` | `PageResponse<DirectoryUserSummaryResponse>` | `DIRECTORY_SEARCH` |
| GET | `/api/v1/directory/users/{userId}` | query `organizationId?`, `projectId?` | `DirectoryUserProfileResponse` | `DIRECTORY_READ` |
| GET | `/api/v1/directory/users/{userId}/professional-profile` | query `organizationId?`, `projectId?` | `DirectoryProfessionalProfileResponse` | `DIRECTORY_READ` |

**Preferences**
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| GET | `/api/v1/preferences/me` | — | `UserPreferencesResponse` | `PREFERENCES_READ_OWN` |
| PATCH | `/api/v1/preferences/me` | `UserPreferencesUpdateRequest` | `UserPreferencesResponse` | `PREFERENCES_WRITE_OWN` |
| GET | `/api/v1/preferences/me/visibility` | — | `VisibilityMapResponse` | `PREFERENCES_READ_OWN` |
| PUT | `/api/v1/preferences/me/visibility` | `UserFieldVisibilityPutRequest` | `VisibilityMapResponse` | `PREFERENCES_WRITE_OWN` |
| PATCH | `/api/v1/preferences/me/visibility/{fieldKey}` | `UserFieldVisibilityPatchRequest` | `UserFieldVisibilityResponse` | `PREFERENCES_WRITE_OWN` |
| GET | `/api/v1/preferences/users/{userId}` | — | `UserPreferencesAdminViewResponse` | `PREFERENCES_READ_USER` |

**Professional** (profil pro, compétences, expériences, certifications, formations, langues, disponibilité, liens)
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| GET | `/api/v1/professional/me` | query `includeArchived` | `UserProfessionalProfileResponse` | `PROFESSIONAL_READ_OWN` |
| PUT | `/api/v1/professional/me` | `ProfessionalProfilePutRequest` | `UserProfessionalProfileResponse` | `PROFESSIONAL_WRITE_OWN` |
| PATCH | `/api/v1/professional/me` | `ProfessionalProfilePatchRequest` | `UserProfessionalProfileResponse` | `PROFESSIONAL_WRITE_OWN` |
| GET | `/api/v1/professional/catalog/skills` | — | `List<SkillCatalogResponse>` | `PROFESSIONAL_READ_OWN` |
| GET/POST/PATCH/DELETE | `/api/v1/professional/me/skills[/{skillId}]` | `UserSkillAddRequest`/`UserSkillUpdateRequest` | `UserSkillResponse` | `PROFESSIONAL_READ/WRITE_OWN` |
| GET/POST/PATCH/DELETE | `/api/v1/professional/me/experiences[/{id}]` | `UserProfessionalExperienceCreateRequest`/`UpdateRequest` | `UserProfessionalExperienceResponse` | `PROFESSIONAL_READ/WRITE_OWN` |
| GET/POST/PATCH/DELETE | `/api/v1/professional/me/certifications[/{id}]` | `CertificationCreateRequest`/`UpdateRequest` | `CertificationResponse` | `PROFESSIONAL_READ/WRITE_OWN` |
| POST | `/api/v1/professional/users/{userId}/certifications/{certificationId}/verification` | `CertificationVerificationRequest` | `CertificationResponse` | `CERTIFICATION_VERIFY` |
| GET/POST/PATCH/DELETE | `/api/v1/professional/me/educations[/{id}]` | `UserEducationCreateRequest`/`UpdateRequest` | `UserEducationResponse` | `PROFESSIONAL_READ/WRITE_OWN` |
| GET | `/api/v1/professional/catalog/languages` | — | `List<LanguageCatalogResponse>` | `PROFESSIONAL_READ_OWN` |
| GET/POST/PATCH/DELETE | `/api/v1/professional/me/languages[/{languageId}]` | `UserLanguageAddRequest`/`UpdateRequest` | `UserLanguageResponse` | `PROFESSIONAL_READ/WRITE_OWN` |
| GET/PUT | `/api/v1/professional/me/availability` | `UserAvailabilityPutRequest` | `UserAvailabilityResponse` | `PROFESSIONAL_READ/WRITE_OWN` |
| GET | `/api/v1/professional/me/availability/history` | — | `List<UserAvailabilityResponse>` | `PROFESSIONAL_READ_OWN` |
| GET/POST/PATCH/DELETE | `/api/v1/professional/me/links[/{id}]` | `UserProfessionalLinkCreateRequest`/`UpdateRequest` | `UserProfessionalLinkResponse` | `PROFESSIONAL_READ/WRITE_OWN` |

**Session**
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| GET | `/api/v1/sessions/me` | query `page`, `size` | `PageResponse<UserSessionResponse>` | `SESSION_READ_OWN` |
| GET | `/api/v1/sessions/me/current` | — | `UserSessionResponse` | `SESSION_READ_OWN` |
| GET | `/api/v1/sessions/me/history` | query `from`, `to`, `eventType`, `page`, `size` | `PageResponse<SessionEventResponse>` | `SESSION_HISTORY_READ_OWN` |
| DELETE | `/api/v1/sessions/me/{sessionId}` | path `sessionId` | `SessionRevocationResponse` | `SESSION_REVOKE_OWN` |
| DELETE | `/api/v1/sessions/me/others` | — | `SessionRevocationResponse` | `SESSION_REVOKE_OWN` |
| GET | `/api/v1/sessions/users/{userId}` | query `page`, `size` | `PageResponse<UserSessionResponse>` | `SESSION_READ_USER` |
| GET | `/api/v1/sessions/users/{userId}/history` | query `from`, `to`, `eventType`, `page`, `size` | `PageResponse<SessionEventResponse>` | `SESSION_HISTORY_READ_USER` |
| DELETE | `/api/v1/sessions/users/{userId}/{sessionId}` | — | `SessionRevocationResponse` | `SESSION_REVOKE_USER` |
| DELETE | `/api/v1/sessions/users/{userId}` | — | `SessionRevocationResponse` | `SESSION_REVOKE_ALL_USER` |

**Storage (fichiers de profil)**
| Méthode | Chemin | Requête | Réponse | Autorisation |
|---|---|---|---|---|
| POST | `/api/v1/profile-files/uploads` | `ProfileFileUploadInitRequest`, `Idempotency-Key?` | `ProfileFileUploadInitResponse` (201) | `STORAGE_WRITE_OWN` |
| POST | `/api/v1/profile-files/{fileId}/complete` | `ProfileFileCompleteRequest?` | `ProfileFileResponse` | `STORAGE_WRITE_OWN` |
| GET | `/api/v1/profile-files/me` | query `category`, `page`, `size` | `PageResponse<ProfileFileResponse>` | `STORAGE_READ_OWN` |
| GET | `/api/v1/profile-files/{fileId}` | — | `ProfileFileResponse` | `STORAGE_READ_OWN` |
| GET | `/api/v1/profile-files/{fileId}/download` | — | `ProfileFileDownloadResponse` | `STORAGE_READ_OWN` |
| DELETE | `/api/v1/profile-files/{fileId}` | — | — (204) | `STORAGE_DELETE_OWN` |
| POST | `/api/v1/profile-files/{fileId}/certifications/{certificationId}` | — | `CertificationResponse` | `STORAGE_WRITE_OWN` |
| GET | `/api/v1/profile-files/users/{userId}` | query `category`, `page`, `size` | `PageResponse<ProfileFileResponse>` | `STORAGE_READ_USER` |
| GET | `/api/v1/profile-files/users/{userId}/{fileId}/download` | — | `ProfileFileDownloadResponse` | `STORAGE_READ_USER` |
| DELETE | `/api/v1/profile-files/users/{userId}/{fileId}` | — | — (204) | `STORAGE_DELETE_USER` |

**Modèle d'autorisation Identity** : `@PreAuthorize("@securityDecisionService.hasPermission(authentication, 'CODE'[, #resourceId])")` — délégation à Security Service en **fail-closed** (503 si dépendance indisponible). Codes : `USER_*`, `ACCOUNT_OPERATION_*`, `DIRECTORY_*`, `PREFERENCES_*`, `PROFESSIONAL_*`, `CERTIFICATION_VERIFY`, `SESSION_*`, `STORAGE_*` (voir `identity-service/docs/contrats/security-service.md`).

### 2.2 Security Service (`securirty-service`)

- Préfixe global : **`/api/v1`**. Port par défaut `8081`. Docs OpenAPI `/v3/api-docs`, Swagger `/swagger-ui.html`.
- Autorisation par **autorités JWT** (`hasAuthority('...')`), alimentées par les rôles realm Keycloak (`realm_access.roles`) via `KeycloakJwtGrantedAuthoritiesConverter`.
- **Aucun endpoint `/me`** en libre-service pour l'utilisateur final (voir §3 et §5).

| Méthode | Chemin                                            | Requête                                                            | Réponse                                             | Autorité                                                               |
| ------- | ------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------- |
| POST    | `/api/v1/authorization/decisions`                 | `AuthorizationDecisionRequest`                                     | `AuthorizationDecisionResponse`                     | `security.decision.evaluate` — **usage machine-to-machine uniquement** |
| POST    | `/api/v1/roles`                                   | `RoleCreateRequest`                                                | `RoleResponse` (201)                                | `security.role.manage`                                                 |
| GET     | `/api/v1/roles`                                   | query `page`, `size`, `state`                                      | `PagedResponse<RoleResponse>`                       | `security.role.read`                                                   |
| GET     | `/api/v1/roles/{id}`                              | —                                                                  | `RoleResponse`                                      | `security.role.read`                                                   |
| PUT     | `/api/v1/roles/{id}`                              | `RoleUpdateRequest`                                                | `RoleResponse`                                      | `security.role.manage`                                                 |
| POST    | `/api/v1/roles/{id}/state`                        | `RoleStateChangeRequest`                                           | `RoleResponse`                                      | `security.role.manage`                                                 |
| GET     | `/api/v1/roles/{id}/permissions`                  | —                                                                  | `RolePermissionsResponse`                           | `security.role.read`                                                   |
| POST    | `/api/v1/roles/{id}/permissions`                  | `RolePermissionChangeRequest`                                      | `RolePermissionsResponse`                           | `security.role.manage`                                                 |
| DELETE  | `/api/v1/roles/{id}/permissions/{permissionCode}` | —                                                                  | `RolePermissionsResponse`                           | `security.role.manage`                                                 |
| POST    | `/api/v1/permissions`                             | `PermissionCreateRequest`                                          | `PermissionResponse` (201)                          | `security.permission.manage`                                           |
| GET     | `/api/v1/permissions`                             | query `page`, `size`, `domain`, `state`                            | `PagedResponse<PermissionResponse>`                 | `security.permission.read`                                             |
| GET     | `/api/v1/permissions/{id}`                        | —                                                                  | `PermissionResponse`                                | `security.permission.read`                                             |
| PUT     | `/api/v1/permissions/{id}`                        | `PermissionUpdateRequest`                                          | `PermissionResponse`                                | `security.permission.manage`                                           |
| POST    | `/api/v1/permissions/{id}/state`                  | `PermissionStateChangeRequest`                                     | `PermissionResponse`                                | `security.permission.manage`                                           |
| POST    | `/api/v1/policies`                                | `PolicyCreateRequest`                                              | `PolicyResponse` (201)                              | `security.policy.manage`                                               |
| GET     | `/api/v1/policies`                                | query `page`, `size`, `state`                                      | `PagedResponse<PolicyResponse>`                     | `security.policy.read`                                                 |
| GET     | `/api/v1/policies/{id}`                           | —                                                                  | `PolicyResponse`                                    | `security.policy.read`                                                 |
| PUT     | `/api/v1/policies/{id}`                           | `PolicyUpdateRequest`                                              | `PolicyResponse`                                    | `security.policy.manage`                                               |
| POST    | `/api/v1/policies/{id}/state`                     | `PolicyStateChangeRequest`                                         | `PolicyResponse`                                    | `security.policy.manage`                                               |
| POST    | `/api/v1/assignments`                             | `RoleAssignmentCreateRequest`                                      | `AssignmentResponse` (201)                          | `security.assignment.manage`                                           |
| GET     | `/api/v1/assignments`                             | query `page`, `size`, `subjectId`, `scopeType`, `scopeId`, `state` | `PagedResponse<AssignmentResponse>`                 | `security.assignment.read`                                             |
| GET     | `/api/v1/assignments/effective-rights`            | query `subjectId` (requis), `scopeType` (requis), `scopeId?`       | `SubjectEffectiveRightsResponse`                    | `security.assignment.read` — **administratif, `subjectId` explicite**  |
| GET     | `/api/v1/assignments/{id}`                        | —                                                                  | `AssignmentResponse`                                | `security.assignment.read`                                             |
| POST    | `/api/v1/assignments/{id}/state`                  | `AssignmentStateChangeRequest`                                     | `AssignmentResponse`                                | `security.assignment.manage`                                           |
| GET     | `/api/v1/audit/changes`                           | query `page`, `size`                                               | `PagedResponse<SecurityChangeAuditResponse>`        | `security.audit.read`                                                  |
| GET     | `/api/v1/audit/decisions`                         | query `page`, `size`                                               | `PagedResponse<AuthorizationDecisionAuditResponse>` | `security.audit.read`                                                  |

**`AuthorizationDecisionRequest`** = `{ actorId, action, resourceType?, resourceId?, scopeType?, scopeId?, context? }`.
**`AuthorizationDecisionResponse`** = `{ decision: ALLOW|DENY, decisionId, reasonCode, policyVersion, evaluatedAt, correlationId }`.
**`SubjectEffectiveRightsResponse`** = `{ subjectId, scopeType, scopeId, roleCodes[], permissionCodes[] }`.

> ⚠️ Le contrat consommé par Identity (`identity-service/docs/contrats/security-service.md`) décrit `POST {SECURITY}/api/v1/authorize` avec `{subject, permission, resourceId}` → `{allowed, reason}`. Ce **chemin et ce DTO ne correspondent pas** à ceux réellement exposés par Security (`/api/v1/authorization/decisions` + `AuthorizationDecisionRequest/Response`). Incohérence backend-à-backend à signaler (hors périmètre frontend) — voir §5.

### 2.3 Project Management Service (`project-management-service`)

- Préfixe global : **`/api/v1`**. Port par défaut `8080`. Docs `/v3/api-docs`, Swagger `/swagger-ui.html`.
- **Aucune `@PreAuthorize` sur les contrôleurs** : l'autorisation est appliquée en couche service (classes `OrganizationAuthorization`, `ProjectAuthorization`, etc.).
- Pagination : `page`, `size`, `sort` sur toutes les collections. Erreurs : `GlobalExceptionHandler` (`ApiError`).

**Organisations / invitations / membres / permissions**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| POST | `/api/v1/organizations` | `OrganizationCreateRequest` | `OrganizationResponse` (201) |
| GET | `/api/v1/organizations` | `page,size,sort` | `PageResponse<OrganizationResponse>` |
| GET | `/api/v1/organizations/{organizationId}` | — | `OrganizationResponse` |
| PUT | `/api/v1/organizations/{organizationId}` | `OrganizationUpdateRequest` | `OrganizationResponse` |
| POST | `/api/v1/organizations/{organizationId}/invitations` | `OrganizationInvitationRequest` | `OrganizationInvitationResponse` (201) |
| GET | `/api/v1/organizations/{organizationId}/invitations` | `page,size,sort` | `PageResponse<OrganizationInvitationResponse>` |
| POST | `/api/v1/organizations/{organizationId}/invitations/{invitationId}/accept` | — | `OrganizationInvitationResponse` |
| POST | `/api/v1/organizations/{organizationId}/invitations/{invitationId}/decline` | — | `OrganizationInvitationResponse` |
| GET | `/api/v1/organizations/{organizationId}/members` | `page,size,sort` | `PageResponse<OrganizationMembershipResponse>` |
| POST | `/api/v1/organizations/{organizationId}/members` | `OrganizationMemberAddRequest` | `OrganizationMembershipResponse` (201) |
| PUT | `/api/v1/organizations/{organizationId}/members/{membershipId}` | `OrganizationMembershipUpdateRequest` | `OrganizationMembershipResponse` |
| DELETE | `/api/v1/organizations/{organizationId}/members/{membershipId}` | — | — (204) |
| POST | `/api/v1/organizations/{organizationId}/permissions` | `OrganizationPermissionGrantRequest` | `OrganizationPermissionResponse` (201) |
| GET | `/api/v1/organizations/{organizationId}/permissions` | `page,size,sort` | `PageResponse<OrganizationPermissionResponse>` |
| DELETE | `/api/v1/organizations/{organizationId}/permissions/{grantId}` | — | — (204) |

**Projets / membres projet**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| POST | `/api/v1/projects` | `ProjectCreateRequest` | `ProjectResponse` (201) |
| GET | `/api/v1/projects` | `page,size,sort` | `PageResponse<ProjectResponse>` |
| GET | `/api/v1/projects/{projectId}` | — | `ProjectResponse` |
| PUT | `/api/v1/projects/{projectId}` | `ProjectUpdateRequest` | `ProjectResponse` |
| POST | `/api/v1/projects/{projectId}/archive` | — | `ProjectResponse` |
| POST | `/api/v1/projects/{projectId}/restore` | — | `ProjectResponse` |
| DELETE | `/api/v1/projects/{projectId}` | — | — (204) |
| GET | `/api/v1/projects/{projectId}/members` | `page,size,sort` | `PageResponse<ProjectMembershipResponse>` |
| POST | `/api/v1/projects/{projectId}/members` | `ProjectMemberAddRequest` | `ProjectMembershipResponse` (201) |
| PUT | `/api/v1/projects/{projectId}/members/{membershipId}` | `ProjectMembershipUpdateRequest` | `ProjectMembershipResponse` |
| DELETE | `/api/v1/projects/{projectId}/members/{membershipId}` | — | — (204) |

**WBS — work items / jalons**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| GET | `/api/v1/projects/{projectId}/work-items` | `page,size,sort` | `PageResponse<WorkItemResponse>` |
| POST | `/api/v1/projects/{projectId}/work-items` | `WorkItemCreateRequest` | `WorkItemResponse` (201) |
| GET | `/api/v1/projects/{projectId}/work-items/{workItemId}` | — | `WorkItemResponse` |
| PUT | `/api/v1/projects/{projectId}/work-items/{workItemId}` | `WorkItemUpdateRequest` | `WorkItemResponse` |
| POST | `/api/v1/projects/{projectId}/work-items/{workItemId}/move` | `WorkItemMoveRequest` | `WorkItemResponse` |
| DELETE | `/api/v1/projects/{projectId}/work-items/{workItemId}` | — | — (204) |
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/milestones[/{milestoneId}]` | `MilestoneCreateRequest`/`UpdateRequest` | `MilestoneResponse` / `PageResponse<MilestoneResponse>` |

**Planification — dépendances / calendriers / contraintes / ordonnancement / baselines**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/dependencies[/{dependencyId}]` | `DependencyCreateRequest`/`UpdateRequest` | `DependencyResponse` / `PageResponse<...>` |
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/calendars[/{calendarId}]` | `CalendarCreateRequest`/`UpdateRequest` | `CalendarResponse` / `PageResponse<...>` |
| GET/POST/DELETE | `/api/v1/projects/{projectId}/calendars/{calendarId}/exceptions[/{exceptionId}]` | `CalendarExceptionCreateRequest` | `CalendarExceptionResponse` / `PageResponse<...>` |
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/constraints[/{constraintId}]` | `ConstraintCreateRequest`/`UpdateRequest` | `ConstraintResponse` / `PageResponse<...>` |
| POST | `/api/v1/projects/{projectId}/scheduling/recalculate` | — | `SchedulingResultResponse` |
| GET/POST/GET | `/api/v1/projects/{projectId}/baselines[/{baselineId}]` | `BaselineCreateRequest` | `BaselineResponse` / `PageResponse<...>` |
| POST | `/api/v1/projects/{projectId}/baselines/{baselineId}/approve` | — | `BaselineResponse` |

**Ressources — ressources / affectations / conflits / dépassements**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/resources[/{resourceId}]` | `ResourceCreateRequest`/`UpdateRequest` | `ResourceResponse` / `PageResponse<...>` |
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/resources/{resourceId}/assignments[/{assignmentId}]` | `ResourceAssignmentCreateRequest`/`UpdateRequest` | `ResourceAssignmentResponse` / `PageResponse<...>` |
| GET | `/api/v1/projects/{projectId}/resource-conflicts` | — | `List<LoadConflictResponse>` |
| GET/POST/GET | `/api/v1/projects/{projectId}/overload-exceptions[/{exceptionId}]` | `OverloadExceptionCreateRequest` | `OverloadExceptionResponse` / `PageResponse<...>` |

**Finance — budgets / coûts / écart budgétaire**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| GET/POST/GET/PUT/DELETE | `/api/v1/projects/{projectId}/budgets[/{budgetId}]` | `BudgetCreateRequest`/`UpdateRequest` | `BudgetResponse` / `PageResponse<...>` |
| GET/POST/GET | `/api/v1/projects/{projectId}/costs[/{costId}]` | `CostRecordCreateRequest` | `CostRecordResponse` / `PageResponse<...>` |
| GET | `/api/v1/projects/{projectId}/budget-vs-actual` | — | `List<BudgetVarianceResponse>` |

**Exécution — avancements / progrès / écarts**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| GET | `/api/v1/projects/{projectId}/execution-updates` | query `workItemId?`, `page,size,sort` | `PageResponse<ExecutionUpdateResponse>` |
| POST | `/api/v1/projects/{projectId}/execution-updates` | `ExecutionUpdateCreateRequest` | `ExecutionUpdateResponse` (201) |
| GET | `/api/v1/projects/{projectId}/progress` | — | `List<ProgressResponse>` |
| GET | `/api/v1/projects/{projectId}/variances` | — | `List<VarianceResponse>` |

**Reporting / exports / audit**
| Méthode | Chemin | Requête | Réponse |
|---|---|---|---|
| GET | `/api/v1/projects/{projectId}/reports` | — | `ProjectDashboardResponse` |
| GET | `/api/v1/projects/{projectId}/reports/schedule` | query `status?`, `type?` | `ScheduleViewResponse` |
| GET | `/api/v1/projects/{projectId}/reports/progress` | — | `List<ProgressResponse>` |
| GET | `/api/v1/projects/{projectId}/reports/export` | query `format?` (CSV défaut/JSON), `share?` | `byte[]` (attachment) |
| GET | `/api/v1/projects/{projectId}/audit` | `page,size,sort` | `PageResponse<AuditRecordResponse>` |

### 2.4 Configuration transverse (à harmoniser — détails en §5)

| Élément                      | Identity                                                         | Security                                                       | Project Management                                                    |
| ---------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| Préfixe API                  | `/api/v1`                                                        | `/api/v1`                                                      | `/api/v1`                                                             |
| Port par défaut              | `8080`                                                           | `8081`                                                         | `8080` (⚠ conflit avec Identity)                                     |
| CORS — propriété             | `aspen.security.cors.allowed-origins`                            | `security.cors.allowed-origins`                                | `app.security.cors.allowed-origins`                                   |
| CORS — origine locale livrée | `localhost:3000, localhost:5173`                                 | `localhost:4200`                                               | (vide)                                                                |
| En-têtes CORS autorisés      | `Authorization, Content-Type, X-Correlation-Id, Idempotency-Key` | `Authorization, Content-Type, X-Correlation-Id`                | `Authorization, Content-Type, X-Correlation-Id`                       |
| CORS `allow-credentials`     | `false`                                                          | `false`                                                        | `false`                                                               |
| JWT — issuer (défaut)        | `http://localhost:8081/realms/aspen`                             | `http://localhost:8080/realms/aspen` (profil local)            | `https://keycloak.local/realms/aspen`                                 |
| JWT — audience (défaut)      | vide (requis hors local/test) ; test = `aspen-identity-service`  | `security-service` (local)                                     | `aspen-api`                                                           |
| En-tête corrélation          | `X-Correlation-Id`                                               | `X-Correlation-Id`                                             | `X-Correlation-Id`                                                    |
| Format d'erreur              | `ApiErrorResponse{timestamp,status,code,message,path,traceId}`   | `ApiErrorResponse{timestamp,status,code,message,path,traceId}` | `ApiError{code,message,correlationId,timestamp,path,details[]}`       |
| Pagination                   | `PageResponse{content,page,size,totalElements,totalPages}`       | `PagedResponse{…}` (champs à confirmer)                        | `PageResponse{content,page,size,totalElements,totalPages,first,last}` |

---

## 3. Endpoints appelés par le frontend et écarts

Le client HTTP commun (`src/services/http/client.ts`) est conforme (Bearer via provider, `X-Correlation-ID`, timeout 30 s, retry GET-only, mapping `ApiError`/`NetworkError`, 401 → handler unique). Les **fonctions métier** des clients service sont désormais typées sur les **contrats confirmés** (Identity, Security lecture, PM Organisations + Projets/WBS + Planification + Ressources lecture) ; seuls les endpoints **sans contrat** restent de simples interfaces/stubs signalés.

| Fonction frontend (fichier)                                                       | Appel actuel (stub)       | Endpoint réel confirmé                                                                                                                                                                                      | Verdict / action                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getMyIdentity` (`src/services/identity/client.ts`)                               | ~~`GET /me/profile`~~     | `GET /api/v1/identities/me` → `UserIdentityResponse`                                                                                                                                                        | **FAIT (Lot 4)** — chemin réel + validation frontière ; statut de compte dérivé (`fetchAccountStatus`).                                                                                                                                                                                                                                          |
| `getAccountStatus` (ancien, `src/services/identity/client.ts`)                    | ~~`GET /account/status`~~ | supprimé — le statut est le champ `status` de `GET /api/v1/identities/me`                                                                                                                                   | **FAIT (Lot 4)** — chemin `/account/status` inexistant supprimé ; enum remappé sur `PENDING_VERIFICATION/ACTIVE/SUSPENDED/DISABLED/DELETED/ANONYMIZED`.                                                                                                                                                                                          |
| `submitAccessRequest` (`src/services/identity/client.ts`, page `/access-request`) | `POST /access-requests`   | **Aucun contrôleur « access request » trouvé** dans Identity Service                                                                                                                                        | **ÉCART (Lot 4)** — pas d'endpoint inventé : interface `AccessRequestGateway` + implémentation par défaut signalant le contrat non confirmé ; ticket `TODO_CONTRATS.md`.                                                                                                                                                                         |
| `getMyPermissions` (ancien, `src/services/security/client.ts`)                    | ~~`GET /me/permissions`~~ | supprimé — **aucun endpoint `/me` utilisateur** dans Security Service                                                                                                                                       | **FAIT (Lot 5)** — stub inventé supprimé ; remplacé par un client admin **lecture seule** (`listRoles`/`getRole`/`getRolePermissions`/`listPermissions`/`getPermission`/`listAssignments`/`getAssignment`/`getEffectiveRights`). L'affichage conditionnel utilisateur reste provisoire (rôles du JWT) ; le droit fin est arbitré par le backend. |
| Client Security admin (nouveau, `src/services/security/client.ts`)                | —                         | `GET /api/v1/roles` · `/roles/{id}` · `/roles/{id}/permissions` · `/permissions` · `/permissions/{id}` · `/assignments` · `/assignments/{id}` · `/assignments/effective-rights?subjectId&scopeType&scopeId` | **FAIT (Lot 5)** — chemins confirmés (6 contrôleurs `security_service`), types alignés sur les DTO réels + validation frontière ; `effective-rights` est **administratif** (`security.assignment.read`, 403 pour un utilisateur standard).                                                                                                       |
| Client PM — Organisations + Projets/WBS + Planification + Ressources + Finance + Exécution/Reporting/Audit (nouveau, `src/services/project-management/client.ts`) | aucune fonction métier    | Organisations : `GET /api/v1/organizations` · `/organizations/{id}` · `/{id}/members` · `/{id}/invitations` · `/{id}/permissions`. Projets/WBS : `GET /api/v1/projects` · `/projects/{id}` · `/projects/{id}/members` · `/projects/{id}/work-items` · `/work-items/{workItemId}` · `/projects/{id}/milestones` · `/milestones/{milestoneId}`. Planification : `GET /projects/{id}/calendars` (+ `/{calendarId}` + `/{calendarId}/exceptions`) · `/projects/{id}/constraints` (+ `/{constraintId}`) · `/projects/{id}/dependencies` (+ `/{dependencyId}`) · `/projects/{id}/baselines` (+ `/{baselineId}`). Ressources : `GET /projects/{id}/resources` (+ `/{resourceId}`) · `/projects/{id}/resources/{resourceId}/assignments` (+ `/{assignmentId}`) · `/projects/{id}/resource-conflicts` (liste non paginée) · `/projects/{id}/overload-exceptions` (+ `/{exceptionId}`). Finance : `GET /projects/{id}/budgets` (+ `/{budgetId}`) · `/projects/{id}/costs` (+ `/{costId}`) · `/projects/{id}/budget-vs-actual` (liste non paginée). Exécution : `GET /projects/{id}/execution-updates` · `/projects/{id}/progress` (liste) · `/projects/{id}/variances` (liste). Reporting : `GET /projects/{id}/reports` · `/reports/schedule` · `/reports/progress` (liste). Audit : `GET /projects/{id}/audit` | **FAIT (Lot 6)** — chemins confirmés (`OrganizationRestController`, `Project(±Membership)RestController`, `WorkItemRestController`, `MilestoneRestController`, `CalendarRestController`, `ConstraintRestController`, `DependencyRestController`, `BaselineRestController`, `ResourceRestController`, `ResourceAssignmentRestController`, `LoadConflictRestController`, `OverloadExceptionRestController`, `BudgetRestController`, `CostRecordRestController`, `BudgetVarianceRestController`, `ExecutionUpdateRestController`, `ProgressRestController`, `VarianceRestController`, `ReportRestController`, `AuditRecordRestController`), types alignés sur les DTO réels + validation frontière. **Lecture seule (GET)** ; reste hors périmètre : actions/écritures (`POST /projects/{id}/scheduling/recalculate`, `POST /execution-updates`) et l'export binaire `GET /reports/export` (attachment, non JSON). |

### Écarts de contrat à consigner (aperçu `docs/ECARTS_BACKEND.md`)

1. **Audience JWT incohérente** : seul PM attend `aspen-api` (le mapper du realm `aspen` produit `aud=aspen-api`) ; Identity exige sa propre audience (vide/`aspen-identity-service`) et Security `security-service`. Un token Keycloak `aspen-api` sera **rejeté** par Identity et Security tels que configurés. → confirme le point ouvert **OPEN-04 / C-11** (bloquant pour les 3 services).
2. **Format d'erreur non uniforme** : Identity/Security renvoient `traceId`, PM renvoie `correlationId` + `details[]`. Le frontend doit lire les deux clés pour conserver le corrélation id (FE-BE-007).
3. **Pagination non uniforme** : Identity omet `first`/`last`, PM les fournit. Normaliser à la frontière (FE-BE-012).
4. **Conflit de port par défaut** : Identity et PM = `8080`. À lever par configuration d'environnement.
5. **CORS par défaut ≠ port frontend** : origines locales livrées (`3000/5173/4200`) n'incluent pas `http://localhost:5005` (port Vite du dépôt). À ajouter côté backend (hors périmètre frontend — signalement).
6. **Incohérence de contrat Security (backend-à-backend)** : le contrat attendu par Identity (`POST /api/v1/authorize`, `{subject,permission,resourceId}`) diffère de l'endpoint réel (`POST /api/v1/authorization/decisions`, `{actorId,action,…}`). Hors périmètre frontend — à signaler.
7. **Cas du header `X-Correlation-ID`** (frontend) vs `X-Correlation-Id` (backends) : HTTP et CORS sont insensibles à la casse, donc conforme ; à confirmer lors du test CORS.

---

## 4. Décision OpenAPI / génération de types (Q-04)

Les 3 services publient OpenAPI (`/api-docs` ou `/v3/api-docs`) mais **aucun fichier `openapi.json` n'est présent dans les dépôts** et les services ne sont pas démarrés dans cet environnement. Décision Q-04 (défaut **c**) : **types manuels + stubs** en attendant, conformément à la règle « aucun endpoint inventé ». Les types seront dérivés des DTO identifiés ci-dessus (noms de classes réels).

---

## 5. Points ouverts (à arbitrer avant l'étape 1)

| #    | Point                                                                                                                                              | Impact                                                                                                                | Statut                                                                                                                                                                                                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OI-1 | **Arbitrage d'authentification** : conserver OIDC `keycloak-js` **et** Direct Access Grants (`loginWithPassword`), ou standardiser sur OIDC seul ? | Sécurité, UX (formulaire custom), fichiers `src/auth/password-grant.ts`, `AuthProvider`, `LoginForm`, `auth/types.ts` | **Résolu (2026-12-10)** — **Option B (SSO OIDC seul)** ; password grant retiré                                                                                                                                                                                                  |
| OI-2 | Confirmation des 4 chemins provisoires `/account/status`, `/me/profile`, `/access-requests`, `/me/permissions`                                     | Étapes 4-6                                                                                                            | **Résolu sauf `/access-requests` (Lots 4-5)** — `/me/profile` + `/account/status` → `/identities/me` ; `/me/permissions` supprimé (aucun endpoint utilisateur) et remplacé par le client Security admin lecture seule ; reste `/access-requests` **sans contrat** → ticket OI-7 |
| OI-3 | Audience JWT (OPEN-04 / C-11) : `aspen-api` commune vs par service                                                                                 | Bloque l'appel effectif des 3 API                                                                                     | Backend — signalé (§3 écart 1)                                                                                                                                                                                                                                                  |
| OI-4 | Forme de la base URL : `http://host` (le client ajoute `/api/v1`) vs `http://host/api/v1`                                                          | `.env`, clients                                                                                                       | **Résolu** : base = origine seule ; chemins `/api/v1/...` portés par les clients                                                                                                                                                                                                |
| OI-5 | Chemins exacts des `VITE_*_API_BASE_URL` (ports/hôtes) pour local/test/prod + CORS backend incluant `:5005`                                        | Étapes 2 & tests                                                                                                      | À définir avec l'infra                                                                                                                                                                                                                                                          |
| OI-6 | Normalisation erreur + pagination (§3 écarts 2-3)                                                                                                  | Étape 3                                                                                                               | **Résolu (Lot 3, 2026-12-10)** — `ApiError` unifié (2 formats : `traceId` // `correlationId` + `details`) et `normalizePage` → `Page<T>` dans `services/http`                                                                                                                   |
| OI-7 | Propriétaire du contrat « demande d'accès » (`/access-requests`) : Identity ou service dédié ?                                                     | Page `/access-request`                                                                                                | À confirmer (OPEN-08 PRD-KC)                                                                                                                                                                                                                                                    |

---

## 6. Point ouvert bloquant OI-1 — arbitrage d'authentification (2 options)

Le PRD FE-BE interdit de laisser **deux parcours contradictoires actifs par défaut** (§ « Décision de cohérence d'authentification »). Le frontend contient aujourd'hui les deux : OIDC `keycloak-js` (Authorization Code + PKCE, page `/login` custom + bouton Google) **et** Direct Access Grants (`loginWithPassword` → `auth/password-grant.ts`, formulaire email/mot de passe custom). Voir décision existante **C-15** (grant password retenu lors d'une session précédente) — à **confirmer**.

### Option A — Conserver les deux parcours (validation sécurité requise)

- **Sécurité** : le frontend **collecte un mot de passe** → écart explicite à AUR-011 (« aucun mot de passe collecté ») et au guide SEC §5.2/§5.4. Risques accrus (XSS sur le champ, bourrage d'identifiants). À compenser : brute-force detection Keycloak, session en mémoire uniquement, aucun log du mot de passe (déjà en place).
- **UX** : conserve le formulaire personnalisé email/mot de passe (décision D1 du PRD-KC) + Google.
- **Fichiers touchés** : aucun retrait — `src/auth/password-grant.ts`, branche `classic` d'`AuthProvider`, `LoginForm` conservés ; ajout du garde-fou « mode d'auth » et de la documentation de l'écart.
- **Statut** : conforme à C-15 ; reste à confirmer.

### Option B — Standardiser sur le SSO OIDC (retirer le password grant)

- **Sécurité** : aligné AUR-011 et guide SEC §5.2 (Authorization Code + PKCE uniquement) ; plus aucun mot de passe collecté par React.
- **UX** : suppression du formulaire email/mot de passe ; la connexion passe par la page Keycloak (redirection). `/login` devient déclencheur uniquement.
- **Fichiers touchés** : suppression de `src/auth/password-grant.ts` (+ test), suppression de `loginWithPassword`/branche `classic` dans `AuthProvider` et `AuthContextValue`, simplification de `LoginForm.tsx` et de `src/auth/types.ts`, mise à jour `.env.example` (retrait du commentaire Direct Access Grants) et de `decisions-and-conflicts.md` (C-15 rouverte).

> Décision attendue de l'utilisateur avant toute modification d'authentification.

**Décision (2026-12-10)** : **Option B retenue** — standardisation sur le **SSO OIDC seul**. Mise en œuvre : suppression de `src/auth/password-grant.ts` (+ test) et des exports `oidcBaseUrl`/`oidcClientId` ; retrait de `loginWithPassword`/`classicSession`/`authMode` d'`AuthProvider` ; retrait du formulaire e-mail/mot de passe de `LoginForm` ; retrait de `AuthError` ; handler 401 → une seule reconnexion SSO ; `.env.example` nettoyé. Voir `decisions-and-conflicts.md` **C-15 (résolu)** et AUR-011 (repasse à `fait`).

**Décisions de configuration (Lot 2, 2026-12-10)** : OI-4 tranché → base URL = **origine seule** (`http://host:port`), sans `/api/v1` (les clients portent le chemin ; le client HTTP résout les chemins de façon absolue). OI-5 provisoire → ports locaux proposés Identity `8080`, Security `8081`, PM `8082` (à confirmer avec l'infra ; PM doit être décalé pour éviter le conflit avec Identity).

**Durcissement du client HTTP (Lot 3, 2026-12-10)** : `errors.ts` — `ApiError` enrichi (`code`, `correlationId` émis par le client, `traceId` backend, `details`, `data`) + getters `isBadRequest`/…/`isRateLimited`/`isServerError` ; `client.ts` — `params` acceptent les tableaux (clés répétées), `extractErrorInfo` unifie les deux formats d'erreur backend en un `traceId`/`details`, timeout `AbortSignal.timeout`, retries GET bornés (jamais sur mutations), masquage des identifiants dans les messages ; `token.ts` — verrou anti-doublon 401 (`notifyUnauthorized`/`resetUnauthorizedState`) réarmé à chaque `setUnauthorizedHandler` ; `pagination.ts` — `normalizePage` → `Page<T>` (enveloppes Identity/Security `content/page`, PM `number/first/last`, tableau brut). OI-6 **résolu**. Couverture : FE-BE-003/004/007/008/009 (tests `client.test.ts` 17, `token.test.ts` 5, `pagination.test.ts` 5).

**Client Identity (Lot 4, 2026-12-10)** : [`getMyIdentity`](file:///c:/Users/LENOVO%20T14S/Desktop/aspen-frontend/src/services/identity/client.ts) → `GET /api/v1/identities/me` (contrat confirmé dans `UserIdentityRestController`), type `UserIdentity` aligné sur `UserIdentityResponse`, validation à la frontière (`parseUserIdentity`, SEC-30/BP-08) ; enum `AccountLifecycleStatus` remappé sur `AccountStatus` réel (`PENDING_VERIFICATION/ACTIVE/SUSPENDED/DISABLED/DELETED/ANONYMIZED`) + `AccountType` (`STANDARD/ADMIN`) ; chemins inventés `/account/status` et `/me/profile` **supprimés**. [`fetchAccountStatus`](file:///c:/Users/LENOVO%20T14S/Desktop/aspen-frontend/src/auth/account.ts) dérive `.status` ; statuts bloquants alignés ; `RequireAuth`/`AccessRequest` (`?reason=`) mis à jour. Contrat « demande d'accès » **non confirmé** → interface `AccessRequestGateway` + implémentation par défaut signalant l'absence de contrat (aucun endpoint inventé). Exigences : FE-BE-001/005/006.

**Client Security admin lecture seule (Lot 5, 2026-12-10)** : [`client.ts`](file:///c:/Users/LENOVO%20T14S/Desktop/aspen-frontend/src/services/security/client.ts) réécrit sur les contrats confirmés des 6 contrôleurs `fr.ece.security_service.*.controllers.api`. Le stub inventé `getMyPermissions` → `GET /me/permissions` est **supprimé** (aucun endpoint « utilisateur » n'existe). Fonctions typées : `listRoles`/`getRole`/`getRolePermissions` (SEC-F-001/003), `listPermissions`/`getPermission` (SEC-F-002), `listAssignments`/`getAssignment`/`getEffectiveRights` (SEC-F-004/005/013). DTO alignés sur `RoleResponse`/`PermissionResponse`/`AssignmentResponse`/`RolePermissionsResponse`/`SubjectEffectiveRightsResponse` ; enums `ScopeType {PLATFORM,ORGANIZATION,PROJECT}`, états `{ACTIVE,INACTIVE}`, `PermissionCriticality {LOW,MEDIUM,HIGH,CRITICAL}` ; validation à la frontière + normalisation pagination (`PagedResponse<T>` Identity/Security). **Périmètre** : lecture seule (écritures admin non typées). `getEffectiveRights` est **administratif** (`security.assignment.read` + `subjectId` explicite) : un utilisateur standard obtiendra un 403 — l'affichage conditionnel côté utilisateur reste provisoire (rôles realm du JWT, arbitrage final par le backend). Exigences : FE-BE-005/006/012 · AUR-016.

**Client PM Organisations (Lot 6, 2026-12-10)** : [`client.ts`](file:///c:/Users/LENOVO%20T14S/Desktop/aspen-frontend/src/services/project-management/client.ts) implémenté sur les contrats confirmés des contrôleurs `fr.ece.project_management_service.organisation.controllers.api`. **Périmètre** : **lecture seule (GET)**, sous-lot **Organisations** d'abord (décision utilisateur). Fonctions typées : `listOrganizations`/`getOrganization` (PMS-ORG-001/002), `listOrganizationMembers` (PMS-ORG-003), `listOrganizationInvitations` (PMS-ORG-004), `listOrganizationPermissions` (PMS-ORG-005/006). DTO alignés sur `OrganizationResponse`/`OrganizationMembershipResponse`/`OrganizationInvitationResponse`/`OrganizationPermissionResponse` ; enums `OrganizationStatus {ACTIVE,ARCHIVED}`, `MembershipStatus {ACTIVE,SUSPENDED,REMOVED}`, `InvitationStatus {PENDING,ACCEPTED,DECLINED,EXPIRED}` ; validation à la frontière + normalisation pagination (`PageResponse<T>` PM avec `first`/`last`). Aucun endpoint inventé. Exigences : FE-BE-005/006/012 · AUR-017.

**Client PM Projets + WBS (Lot 6, 2026-12-10)** : extension du même fichier sur les contrats confirmés de `ProjectRestController` (`/api/v1/projects`), `ProjectMembershipRestController` (`/projects/{id}/members`), `WorkItemRestController` (`/projects/{id}/work-items`) et `MilestoneRestController` (`/projects/{id}/milestones`). **Périmètre** : **lecture seule (GET)**. Fonctions typées : `listProjects`/`getProject` (PMS-PRJ-001), `listProjectMembers` (PMS-PRJ-006), `listWorkItems`/`getWorkItem` (PMS-WBS-001), `listMilestones`/`getMilestone` (PMS-WBS-003). DTO alignés sur `ProjectResponse`/`ProjectMembershipResponse`/`WorkItemResponse`/`MilestoneResponse` ; enums `ProjectStatus {DRAFT,ACTIVE,ARCHIVED}`, `WorkItemType {TASK,SUBTASK,MILESTONE}`, `WorkItemStatus {TODO,IN_PROGRESS,DONE}` (**valeurs provisoires OQ-005 côté backend**). Aucun endpoint inventé. Exigences : FE-BE-005/006/012 · AUR-017.

**Client PM Planification (Lot 6, 2026-12-10)** : extension du même fichier sur les contrats confirmés de `CalendarRestController` (`/projects/{id}/calendars` + `/{calendarId}/exceptions`), `ConstraintRestController` (`/constraints`), `DependencyRestController` (`/dependencies`) et `BaselineRestController` (`/baselines`). **Périmètre** : **lecture seule (GET)**. Fonctions typées : `listCalendars`/`getCalendar`/`listCalendarExceptions` (PMS-PLAN-004/005), `listConstraints`/`getConstraint` (PMS-PLAN-006), `listDependencies`/`getDependency` (PMS-PLAN-002/003), `listBaselines`/`getBaseline` (PMS-PLAN-010). DTO alignés sur `CalendarResponse`/`CalendarExceptionResponse`/`ConstraintResponse`/`DependencyResponse`/`BaselineResponse` ; enums `CalendarScope {PROJECT,TEAM,RESOURCE}`, `ConstraintType {ASAP,ALAP,START_NO_EARLIER_THAN,…}` (**provisoires OQ-006**), `DependencyType {FS,SS,FF,SF}`, `BaselineStatus {DRAFT,APPROVED}`. **Non typé (hors lecture)** : `POST /projects/{id}/scheduling/recalculate` (action de recalcul, `SchedulingResultResponse`). Aucun endpoint inventé. Exigences : FE-BE-005/006/012 · AUR-017.

**Client PM Ressources (Lot 6, 2026-12-10)** : extension du même fichier sur les contrats confirmés de `ResourceRestController` (`/projects/{id}/resources`), `ResourceAssignmentRestController` (`/projects/{id}/resources/{resourceId}/assignments`), `LoadConflictRestController` (`/projects/{id}/resource-conflicts`) et `OverloadExceptionRestController` (`/projects/{id}/overload-exceptions`). **Périmètre** : **lecture seule (GET)**. Fonctions typées : `listResources`/`getResource` (PMS-RES-001), `listResourceAssignments`/`getResourceAssignment` (PMS-RES-002), `listLoadConflicts` (PMS-RES-004/005 — **résultat calculé en liste non paginée, non destructif**), `listOverloadExceptions`/`getOverloadException` (PMS-RES-006). DTO alignés sur `ResourceResponse`/`ResourceAssignmentResponse`/`LoadConflictResponse`/`OverloadExceptionResponse` ; enum `ResourceType {HUMAN,EQUIPMENT,MATERIAL}` (**provisoires OQ-007**). **Non typé (écritures)** : `POST/PUT/DELETE` ressources + affectations et `POST` exceptions de surcharge (le recalcul de charge reste une action backend). Aucun endpoint inventé. Exigences : FE-BE-005/006/012 · AUR-017.

**Client PM Finance (Lot 6, 2026-12-10)** : extension du même fichier sur les contrats confirmés de `BudgetRestController` (`/projects/{id}/budgets`), `CostRecordRestController` (`/projects/{id}/costs`) et `BudgetVarianceRestController` (`/projects/{id}/budget-vs-actual`). **Périmètre** : **lecture seule (GET)**. Fonctions typées : `listBudgets`/`getBudget` (PMS-FIN-001), `listCosts`/`getCost` (PMS-FIN-002/003), `listBudgetVariances` (PMS-FIN-004 — **résultat calculé en liste non paginée, agrégé par devise**). DTO alignés sur `BudgetResponse`/`CostRecordResponse`/`BudgetVarianceResponse` ; enums `BudgetType {INITIAL,REVISED,CONTINGENCY}` et `CostCategory {LABOR,MATERIAL,EQUIPMENT,SUBCONTRACTING,OTHER}` (**provisoires OQ-008**). Validation à la frontière + normalisation pagination. Aucun endpoint inventé. Exigences : FE-BE-005/006/012 · AUR-017.

**Client PM Exécution / Reporting / Audit (Lot 6, 2026-12-10)** : extension du même fichier sur les contrats confirmés de `ExecutionUpdateRestController` (`/projects/{id}/execution-updates`), `ProgressRestController` (`/projects/{id}/progress`), `VarianceRestController` (`/projects/{id}/variances`), `ReportRestController` (`/projects/{id}/reports`, `/reports/schedule`, `/reports/progress`) et `AuditRecordRestController` (`/projects/{id}/audit`). **Périmètre** : **lecture seule (GET)**. Fonctions typées : `listExecutionUpdates` (PMS-EXEC-001/002, filtre `workItemId`), `listProgress`/`listReportProgress` (PMS-EXEC-003 / PMS-REP-003), `listExecutionVariances` (PMS-EXEC-005), `getProjectDashboard` (PMS-REP-001), `getScheduleView` (PMS-REP-002, filtres `status`/`type`), `listAuditRecords` (PMS §11). DTO alignés sur `ExecutionUpdateResponse`/`ProgressResponse`/`VarianceResponse`/`ProjectDashboardResponse`(+`BudgetSummary`)/`ScheduleViewResponse`(+`ScheduleViewRow`)/`AuditRecordResponse` ; enums `ExecutionStatus {TODO,IN_PROGRESS,BLOCKED,DONE}` (**provisoires OQ-005**) et `AuditAction {CREATE,UPDATE,DELETE,ARCHIVE,RESTORE,INVITE,ACCEPT_INVITATION,DECLINE_INVITATION,GRANT_PERMISSION,REVOKE_PERMISSION,ASSIGN,UNASSIGN}`. **Non typé (hors lecture JSON)** : `POST /execution-updates` (écriture), `POST /scheduling/recalculate` (action) et `GET /reports/export` (réponse binaire `byte[]` en `attachment`). Aucun endpoint inventé. Exigences : FE-BE-005/006/012 · AUR-017.

---

## 7. Prochaines étapes (après validation)

1. **Étape 1** : ce document validé.
2. **Étape 2** : configuration (`VITE_*_API_BASE_URL`, `.env.example`, validation au démarrage).
3. **Étape 3** : durcissement du client HTTP (normalisation erreur/pagination, stratégie 401 unique, masquage des logs).
4. **Étapes 4-6** : clients Identity, Security, PM selon les endpoints confirmés + types/mappers DTO.
5. **Étape 7** : raccordement des écrans (suppression des fetch ad hoc, 5 états).
6. **Étape 8** : `docs/TRACABILITE.md`. **Étape 9** : tests (MSW + Playwright). **Étape 10** : validation finale.

- Livrables complémentaires à produire : `docs/TODO_CONTRATS.md` (tickets `/access-requests`, `/me/permissions`, etc.) et `docs/ECARTS_BACKEND.md` (§3).
