# MODULES — Découpage du frontend ASPEN (intégration Keycloak)

Modules Phase 0 de `docs/PROMPT_INTEGRATION_KEYCLOACK.md`. Chaque module : dossier/fichiers, responsabilités, dépendances, exigences couvertes (IDs de `REQUIREMENTS_INDEX.md`), tests attendus.

Légende : **existant** = déjà dans le code · **partiel** = commencé · **à créer** = non commencé.

## M1 — Configuration d'environnement

- **Fichiers** : `.env.example`, `.env` (local, hors git), `src/config.ts`, `src/vite-env.d.ts`, `src/auth/keycloak.ts` (lecture `VITE_OIDC_*`)
- **Responsabilités** : variables `VITE_*` publiques documentées (app, assets, OIDC issuer/client/redirect/post-logout/realm, `VITE_DISABLE_AUTH`, `VITE_*_API_BASE_URL`) ; aucun secret ; parsing issuer→url+realm ; bascule auth on/off.
- **Dépendances** : aucune.
- **Exigences** : KCF-003, KCF-004, KCF-005, AUR-NFR-003, AUR-NFR-008, SEC-37.
- **Tests** : parsing issuer (unitaire `keycloak.ts`), `.env.example` complet.
- **État** : **existant** — à compléter : doc des URI par environnement (OPEN), test unitaire du parsing.

## M2 — Module OIDC (client, PKCE S256, state/nonce)

- **Fichiers** : `src/auth/keycloak.ts` (instance `keycloak-js`), `src/providers/AuthProvider.tsx` (init `check-sso`, `pkceMethod:'S256'`).
- **Responsabilités** : init OIDC Discovery realm `aspen`, PKCE S256, state/nonce gérés par la lib, client public sans secret, gestion `onLoad`, erreurs d'init.
- **Dépendances** : M1.
- **Exigences** : KCF-001, KCF-002, KCF-003, KCF-004, KCF-006, AUR-011, AUR-013, SEC-16, SEC-17.
- **Tests** : unitaire config (pkceMethod, realm parsing) ; E2E login réel sur realm local (AT : connexion AuthCode+PKCE, rejet state invalide).
- **État** : **existant** — à valider E2E + tests de rejet (KCF-006).

## M3 — Contexte d'authentification (AuthProvider)

- **Fichiers** : `src/providers/AuthProvider.tsx`, `src/auth/types.ts`.
- **Responsabilités** : statut `loading/authenticated/unauthenticated/unconfigured` ; `login()` (redirect Keycloak), `logout()`, `getAccessToken()` (`updateToken` + refresh) ; enregistrement du token provider auprès du client HTTP ; `VITE_DISABLE_AUTH` bypass dev.
- **Dépendances** : M2, M5 (token provider).
- **Exigences** : KCF-008, KCF-009, KCF-011, AUR-011, AUR-NFR-004, SEC-18, SEC-21.
- **Tests** : `RequireAuth.test.tsx` (existant) ; tests `getAccessToken`/refresh à ajouter.
- **État** : **existant** — refresh/silent-check à durcir (OPEN : politique renouvellement).

## M4 — Stockage des tokens en mémoire

- **Fichiers** : `keycloak-js` (interne), `src/auth/keycloak.ts`, `src/services/http/token.ts`.
- **Responsabilités** : tokens jamais persistés (`localStorage`/`sessionStorage` interdits) ; accès token uniquement via `getAccessToken()` ; purge à logout.
- **Dépendances** : M2, M3.
- **Exigences** : KCF-008, AUR-NFR-004, SEC-18, SEC-28.
- **Tests** : test de non-persistance (revue + test unitaire vérifiant absence écriture storage).
- **État** : **existant** — revue + test explicite à ajouter.

## M5 — Client API avec Bearer token

- **Fichiers** : `src/services/http/{client,errors,token,index}.ts`, `src/services/{identity,security,project-management}/client.ts`.
- **Responsabilités** : `createHttpClient(baseUrl)` ; Bearer via `setAccessTokenProvider` ; `X-Correlation-ID` ; timeout 30 s ; `ApiError`/`NetworkError` ; mapping 401→re-login, 403/404/409/422/5xx ; retry GET-only opt-in ; `credentials:'omit'`.
- **Dépendances** : M3 (token provider), M1 (base URLs).
- **Exigences** : KCF-009, AUR-018, AUR-NFR-005, AUR-NFR-008, BP-23 à BP-26, BP-29, SEC-40.
- **Tests** : `client.test.ts` (10 cas existants) ; ajouter cas Bearer absent/401.
- **État** : **existant** — endpoints services = stubs « contrat à confirmer » (Q-04).

## M6 — Page callback OIDC

- **Fichiers** : `src/pages/authentication/AuthCallback.tsx`, `src/routes/router.tsx`.
- **Responsabilités** : traiter le retour Keycloak (`?code`/`?state`/erreurs), échange code→tokens, navigation vers destination d'origine ou `/app`, états UI (chargement, erreur, refus).
- **Dépendances** : M2, M3.
- **Exigences** : KCF-006, KCF-007, SEC-16.
- **Tests** : tests états callback (succès/erreur/refus) ; E2E sur realm local.
- **État** : **partiel** — callback basique ; états d'erreur fins (refus, expiration, state invalide) à compléter.

## M7 — Récupération profil/statut via Identity Service

- **Fichiers** : `src/auth/account.ts`, `src/services/identity/client.ts`.
- **Responsabilités** : `fetchAccountStatus(accessToken)` → statut ASPEN ; `getMyProfile` ; mapping statuts non actifs → blocage UX ; « contrat à confirmer » tant que l'OpenAPI Identity manque.
- **Dépendances** : M5, contrat Identity (Q-04).
- **Exigences** : KCF-010, AUR-012, AUR-015.
- **Tests** : unitaire mapping statuts ; MSW pour réponses Identity.
- **État** : **partiel** — stub retourne `active` ; `AccountLifecycleStatus` à aligner sur enum réel (OPEN : PENDING/APPROVED/…).

## M8 — Logout OIDC

- **Fichiers** : `src/providers/AuthProvider.tsx` (`logout()`), `src/layouts/main-layout/common/ProfileMenu.tsx`.
- **Responsabilités** : `keycloak.logout({redirectUri})` end-session + post-logout URI autorisée ; purge état local (contexte auth, éventuels caches) ; retour `/login`.
- **Dépendances** : M2, M3, M1 (post-logout URI).
- **Exigences** : KCF-011, SEC-21, AUR-011.
- **Tests** : E2E logout (session KC terminée + état vidé) ; unitaire purge.
- **État** : **existant** — E2E à exécuter.

## M9 — Adaptation Login (déclencheur OIDC)

- **Fichiers** : `src/pages/authentication/Login.tsx`, `src/components/sections/authentications/LoginForm.tsx`, `src/layouts/auth-layout/`.
- **Responsabilités** : page login sans formulaire mot de passe ; bouton « Se connecter » → `login()` ; gestion `unconfigured` (pas d'OIDC) ; `redirect` retour après login.
- **Dépendances** : M2, M3, AuthLayout.
- **Exigences** : KCF-001, KCF-002, KCF-003, AUR-011, KCF-014.
- **Tests** : rendu page login ; clic → redirect (mock keycloak).
- **État** : **existant** — à peaufiner (retour URL, erreurs).

## M10 — Adaptation Sign up → demande d'accès

- **Fichiers** : `src/pages/authentication/AccessRequest.tsx`, `src/routes/paths.ts` (`/access-request`), futur formulaire + `services/identity`.
- **Responsabilités** : parcours demande d'accès (Google → Keycloak → demande) ; soumission à Identity ; statuts ; **aucune activation directe** ; page aussi cible du blocage compte non actif (M7).
- **Dépendances** : M5, M7, contrat Identity (Q-04, OPEN statuts).
- **Exigences** : KCF-013, AUR-014, AUR-012.
- **Tests** : rendu + soumission (mock) ; cas statuts.
- **État** : **partiel** — page informative ; formulaire/soumission à créer (contrat à confirmer).

## M11 — Guards UX et routes protégées

- **Fichiers** : `src/auth/RequireAuth.tsx`, `src/routes/{router,paths,sitemap}.ts`.
- **Responsabilités** : guard = UX uniquement ; loading → loader ; non auth → `/login` ; compte non actif → `/access-request?reason=` ; routes publiques/protégées centralisées ; sitemap par domaines.
- **Dépendances** : M3, M7.
- **Exigences** : KCF-014, AUR-010, AUR-021.
- **Tests** : `RequireAuth.test.tsx` (4 cas existants) ; tests redirection par statut.
- **État** : **existant** — UX seule, à documenter comme telle.

## M12 — États UI et gestion d'erreurs

- **Fichiers** : `src/components/common/ModulePlaceholder.tsx`, `src/components/loading/PageLoader.tsx`, `src/services/http/errors.ts`, pages d'erreur (`src/pages/errors/`).
- **Responsabilités** : états loading/empty/error/success/forbidden explicites ; mapping `ApiError`/`NetworkError` → messages utilisateur sans détail technique ; pages 404/403/erreur serveur ; états OIDC (session expirée, refus, compte non actif).
- **Dépendances** : M5, composants communs.
- **Exigences** : KCF-007, AUR-022, AUR-NFR-005, BP-25, BP-30 à BP-32, SEC-40.
- **Tests** : `ModulePlaceholder.test.tsx` ; tests mapping erreurs ; pages d'erreur.
- **État** : **partiel** — placeholder + erreurs HTTP OK ; états OIDC fins et composants d'états réutilisables à généraliser.

## M13 — Intégration MainLayout/AuthLayout

- **Fichiers** : `src/layouts/{main-layout,auth-layout}/`, `src/layouts/main-layout/common/ProfileMenu.tsx`, `src/layouts/main-layout/sidenav/`, `src/routes/sitemap.ts`.
- **Responsabilités** : shell authentifié (sidenav, appbar, footer) ; menus conditionnés par permissions connues (affichage seul) ; utilisateur réel depuis le token ; logout ; layout public login/callback/access-request ; branding ASPEN.
- **Dépendances** : M3, M8, M9, permissions (phase 5).
- **Exigences** : AUR-003, AUR-005, AUR-010, AUR-016, AUR-021, KCF-011.
- **Tests** : rendu layout ; menu filtré par permissions (mock).
- **État** : **existant** — ProfileMenu branché sur session réelle ; filtrage permissions en attente contrat Security (Q-05).

## Modules transverses (rappel, hors périmètre KCF mais liés)

- **theme** : clair/sombre, tokens bleu nuit (AUR-006…009) — partiel (sombre TODO).
- **features/*** : domaines métier placeholders → phase 5 (AUR-017, Q-04).
- **services/{security,project-management}** : stubs en attente OpenAPI.

## Ordre d'implémentation recommandé (Phase 1)

1. **M1+M2+M3+M4** (fondations OIDC) — déjà largely DONE : valider E2E realm local, tests rejet state/callback.
2. **M6+M8+M9** (callback, logout, login UX) — compléter états d'erreur + E2E.
3. **M5+M7** (client API + profil/statut) — stubs en attente contrats ; tests MSW.
4. **M10+M11+M12+M13** (demande d'accès, guards, états, layout) — demande d'accès réelle dès contrat Identity.
5. Phase 5 métier (features) — bloquée par OpenAPI (Q-04).
