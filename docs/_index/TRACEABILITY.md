# TRACEABILITY — Matrice exigence → module → fichiers → test → statut

Mise à jour à chaque module terminé (Phase 2 du prompt). Références modules : `MODULES.md` (M1…M13). Références exigences : `REQUIREMENTS_INDEX.md`.

Statuts : **TODO** / **EN COURS** / **DONE** / **PARTIEL** (implémenté, validation E2E/contrat restante).

## KCF — Intégration Keycloak frontend

| Exigence                                 | Module  | Fichiers                                                                                     | Test                                                                       | Statut                                     |
| ---------------------------------------- | ------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------ |
| KCF-001 AuthCode+PKCE S256               | M2      | `src/auth/keycloak.ts`, `src/providers/AuthProvider.tsx`                                     | `e2e/oidc.spec.ts` (login réel `demo` → `/app`)                            | DONE (realm local)                         |
| KCF-002 Redirection, pas de mot de passe | M9      | `src/pages/authentication/Login.tsx`, `LoginForm.tsx`                                        | revue + E2E                                                                | DONE                                       |
| KCF-003 Realm `aspen`                    | M1, M2  | `keycloak.ts` (`parseIssuer`, `VITE_OIDC_REALM`)                                             | `keycloak.test.ts` (realm parsing, issuer standard/override/défaut)        | DONE                                       |
| KCF-004 Client public sans secret        | M1, M2  | `.env.example`, `keycloak.ts`                                                                | audit bundle en CI (à ajouter) ; pas de secret dans la config              | PARTIEL                                    |
| KCF-005 Allowlist URIs/origins           | M1      | `.env.example`, `keycloak/aspen-realm.json`                                                  | revue config par env                                                       | PARTIEL (local OK, multi-env TODO)         |
| KCF-006 state/nonce, rejet invalides     | M2, M6  | `keycloak.ts`, `AuthCallback.tsx`                                                            | `AuthCallback.test.tsx` (état `?error=`) ; rejet state = keycloak-js + E2E | PARTIEL (E2E restant)                      |
| KCF-007 États UI callback/erreurs        | M6, M12 | `AuthCallback.tsx` (page erreur dédiée), `LoginForm.tsx` (session expirée)                   | `AuthCallback.test.tsx` (6 cas)                                            | DONE                                       |
| KCF-008 Tokens en mémoire                | M4      | `keycloak.ts`, `token.ts`                                                                    | `no-storage.test.ts` (garde-fou src/auth + services/http)                  | DONE                                       |
| KCF-009 Bearer sur appels API            | M5      | `services/http/{client,token}.ts`, `AuthProvider.tsx`                                        | `client.test.ts` (10 cas)                                                  | DONE                                       |
| KCF-010 Profil/statut via Identity       | M7      | `auth/account.ts` (`isAccountBlocked`, enum OPEN-07), `services/identity/client.ts`          | `account.test.ts` (8 cas), `identity/client.test.ts` (4 cas)               | PARTIEL (stub, contrat Q-04)               |
| KCF-011 Logout OIDC + nettoyage          | M8      | `AuthProvider.tsx`, `ProfileMenu.tsx`                                                        | `e2e/oidc.spec.ts` (logout → `/login`)                                     | DONE (realm local)                         |
| KCF-012 Jamais token Google vers API     | M5      | `services/http/client.ts`                                                                    | revue (aucun token Google manipulé)                                        | DONE par construction                      |
| KCF-013 Sign up → demande d'accès        | M10     | `AccessRequest.tsx` (formulaire), `services/identity/client.ts` (`submitAccessRequest` stub) | `AccessRequest.test.tsx` (5 cas)                                           | PARTIEL (endpoint « contrat à confirmer ») |
| KCF-014 Guards = UX uniquement           | M11     | `RequireAuth.tsx`, `router.tsx`                                                              | `RequireAuth.test.tsx` (10 cas)                                            | DONE                                       |

## AUR — Synthèse par exigence clé

| Exigence                                    | Module          | Fichiers                                                           | Test                                               | Statut                                       |
| ------------------------------------------- | --------------- | ------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------------- |
| AUR-001/002 Socle + dépôt indépendant       | —               | tout le dépôt                                                      | build CI                                           | DONE                                         |
| AUR-003 Domaines dans app unique            | M13, features   | `routes/*`, `features/*`                                           | smoke Playwright                                   | PARTIEL (placeholders)                       |
| AUR-004 Réutiliser Aurora                   | —               | `docs/index/aurora-inventory.md`                                   | revue                                              | DONE                                         |
| AUR-005 Identité ASPEN                      | M13             | `index.html`, `Logo.tsx`, `aspen.svg`                              | revue visuelle                                     | DONE (logo officiel TODO)                    |
| AUR-006 Thème bleu nuit                     | theme           | `src/theme/*`                                                      | revue                                              | DONE (validation marque)                     |
| AUR-007/008/009 Thèmes clair/sombre/bascule | settings, theme | `ThemeProvider`, `theme.ts`, `ThemeToggler`                        | tests visuels (à écrire)                           | PARTIEL (sombre TODO)                        |
| AUR-010 Routes publiques/protégées          | M11             | `routes/{router,paths,sitemap}.ts`, `RequireAuth.tsx`              | `RequireAuth.test.tsx`                             | DONE                                         |
| AUR-011 Login OIDC PKCE                     | M2, M9          | `keycloak.ts`, `AuthProvider.tsx`, `Login.tsx`                     | `e2e/oidc.spec.ts`                                 | DONE (realm local)                           |
| AUR-012 État compte via Identity            | M7, M11         | `account.ts`, `RequireAuth.tsx`                                    | `account.test.ts`, `RequireAuth.test.tsx`          | PARTIEL (stub)                               |
| AUR-013 Google via Keycloak                 | M2              | realm KC (hors code)                                               | E2E quand IdP configuré                            | PARTIEL (dépend realm)                       |
| AUR-014 Sign up → demande d'accès           | M10             | `AccessRequest.tsx`                                                | `AccessRequest.test.tsx`                           | PARTIEL                                      |
| AUR-015 Identity Service                    | M5, M7          | `services/identity/client.ts`                                      | `identity/client.test.ts` (4 cas)                  | PARTIEL (stub Q-04)                          |
| AUR-016 Security Service                    | M5, M13         | `services/security/client.ts`                                      | `security/client.test.ts` (2 cas)                  | PARTIEL (stub Q-05)                          |
| AUR-017 Project Management                  | features        | `features/*`, `ModulePlaceholder.tsx`                              | `ModulePlaceholder.test.tsx`                       | PARTIEL (OpenAPI Q-04)                       |
| AUR-018 Client HTTP commun                  | M5              | `services/http/*`                                                  | `client.test.ts` (10 cas)                          | DONE                                         |
| AUR-019 Données démo isolées                | —               | `import.meta.env.DEV`, routes                                      | revue prod                                         | PARTIEL (`src/data/*` encore importé en dev) |
| AUR-020 Inventaire avant suppression        | —               | `aurora-inventory.md`                                              | revue                                              | EN COURS                                     |
| AUR-021 Responsive/clavier                  | M13, tous       | layouts, composants                                                | E2E clavier + audit (à faire)                      | TODO                                         |
| AUR-022 États loading/empty/error           | M12             | `ModulePlaceholder`, `FeedbackState`, `errors.ts`, `PageForbidden` | `FeedbackState.test.tsx`, `AccessRequest.test.tsx` | PARTIEL                                      |
| AUR-023 UI ≠ autorisation                   | M11             | `RequireAuth.tsx`                                                  | tests négatifs (à écrire)                          | TODO (backend = autorité)                    |
| AUR-024 Tests API/UI                        | transverses     | `*.test.tsx`, `e2e/`                                               | Vitest 75 + Playwright 5 (dont 2 OIDC réels)       | EN COURS                                     |
| AUR-025 Build reproductible                 | app/core        | `package.json`, CI                                                 | `npm run build` + CI                               | DONE                                         |

## AUR-NFR

| Exigence                             | Module      | Fichiers                                   | Test                                | Statut                     |
| ------------------------------------ | ----------- | ------------------------------------------ | ----------------------------------- | -------------------------- |
| NFR-001 TS strict                    | —           | `tsconfig.json`                            | `npm run typecheck`                 | DONE                       |
| NFR-002 Dépendances verrouillées     | —           | `package-lock.json`                        | `npm ci` + audit                    | DONE (7 modérées dev-only) |
| NFR-003 Aucun secret                 | M1          | `.env*`, bundle                            | scan secrets CI (à ajouter)         | DONE                       |
| NFR-004 Tokens hors localStorage     | M4          | `keycloak.ts`                              | `no-storage.test.ts`                | DONE                       |
| NFR-005 Erreurs sans fuite           | M5, M12     | `errors.ts`, pages erreur, `FeedbackState` | tests mapping + messages génériques | PARTIEL                    |
| NFR-006 Perf surveillée              | transverses | budgets CI (à définir)                     | Lighthouse CI (à ajouter)           | TODO                       |
| NFR-007 Composants communs           | M12         | `components/common`                        | revue                               | EN COURS                   |
| NFR-008 Environnements configurables | M1          | `.env.example`                             | revue                               | DONE                       |
| NFR-009 Navigateurs ciblés           | transverses | Browserslist (à définir)                   | tests navigateurs (à faire)         | TODO                       |
| NFR-010 A11y + responsive            | transverses | tout l'UI                                  | axe + checklist (à faire)           | TODO                       |

## Tests existants (référence)

- `src/services/http/client.test.ts` — 10 cas (headers, params, erreurs, 401, retry GET-only)
- `src/auth/keycloak.test.ts` — 9 cas (config OIDC, parse issuer, URI redirect/post-logout, disable auth) — étape 1
- `src/auth/no-storage.test.ts` — garde-fou KCF-008 (aucun accès storage dans auth/http) — étape 1
- `src/providers/AuthProvider.test.tsx` — 8 cas (statuts, mapping user, refresh token, logout) — étape 1
- `src/lib/auth-return-to.test.ts` — 3 cas (returnTo usage unique, clear, sessionExpired) — étape 2
- `src/pages/authentication/AuthCallback.test.tsx` — 6 cas (loader, redirect /app, redirect returnTo, /login, erreur `?error=`, Réessayer) — étape 2
- `src/auth/RequireAuth.test.tsx` — 10 cas (loader, redirect, 5 statuts bloqués, approved/active/unknown autorisés) — étape 2/3
- `src/auth/account.test.ts` — 8 cas (isAccountBlocked ×8) — étape 3
- `src/services/identity/client.test.ts` — 4 cas (config, /account/status Bearer, /me/profile, ApiError) — étape 3
- `src/services/security/client.test.ts` — 2 cas (/me/permissions Bearer, 403→ApiError) — étape 3
- `src/pages/authentication/AccessRequest.test.tsx` — 5 cas (formulaire, validation e-mail, succès, erreur+référence, ?reason=) — étape 4
- `src/components/common/FeedbackState.test.tsx` — 2 cas — étape 4
- `src/components/common/ModulePlaceholder.test.tsx` — 1 cas
- `e2e/smoke.spec.ts` — 3 cas (`/login`, redirect `/app`→`/login`, `/404`)
- `e2e/oidc.spec.ts` — 2 cas E2E réels (login `demo`→`/app`, logout→`/login`), auto-skip sans Keycloak — étape 5

## Prochains tests à écrire (par priorité)

1. ~~E2E OIDC réel sur realm local~~ — fait (`e2e/oidc.spec.ts`, 2 cas verts)
2. Rejet state/callback invalide (KCF-006) — `?error=` couvert unitairement ; rejet state = keycloak-js, test E2E négatif possible plus tard
3. ~~Non-persistance token storage (KCF-008/NFR-004)~~ — fait (`no-storage.test.ts`)
4. ~~Mapping statuts compte (KCF-010/AUR-012)~~ — fait (`account.test.ts` + enum OPEN-07 « À VALIDER ») ; reste le contrat Identity réel
5. ~~États d'erreur callback + pages 403/404 (KCF-007/AUR-022)~~ — callback + `/403` faits ; reste l'intégration des états dans les features (étape livraisons métier)
