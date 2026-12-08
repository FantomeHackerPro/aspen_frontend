# IMPLEMENTATION_PLAN — Ordre d'implémentation (Phase 1)

Ordre proposé pour les modules M1…M13 de `MODULES.md`. Chaque étape : fichiers, exigences couvertes, critères de « terminé ». Validation requise avant chaque module en Phase 2 (sauf « enchaîne »).

## Étape 1 — Fondations OIDC (M1, M2, M3, M4) —majoritairement DONE, à durcir

- **Fichiers** : `src/auth/keycloak.ts`, `src/providers/AuthProvider.tsx`, `src/auth/types.ts`, `.env.example`
- **Exigences** : KCF-001, KCF-003, KCF-004, KCF-006 (partie config), KCF-008, AUR-011, AUR-NFR-003/004/008, SEC-16/17/18
- **Travaux** :
  - test unitaire `parseIssuer` + config OIDC (realm parsing, `VITE_DISABLE_AUTH`)
  - test non-persistance tokens (aucune écriture `localStorage`/`sessionStorage` par le code auth)
  - vérifier `getAccessToken`/`updateToken` (refresh avant expiration, OQ-3/OQ-5)
  - documenter les URI par environnement dans `.env.example` (OQ-4)
- **Terminé quand** : tests verts, E2E login `demo` sur realm local réussi, aucune écriture storage token.

## Étape 2 — Callback, logout, login UX (M6, M8, M9)

- **Fichiers** : `src/pages/authentication/AuthCallback.tsx`, `src/pages/authentication/Login.tsx`, `src/components/sections/authentications/LoginForm.tsx`, `src/providers/AuthProvider.tsx`, `src/layouts/main-layout/common/ProfileMenu.tsx`
- **Exigences** : KCF-006, KCF-007, KCF-011, KCF-002, AUR-011, AUR-010, SEC-21
- **Travaux** :
  - `AuthCallback` : états explicites (chargement, succès, refus `error=` Keycloak, state invalide, expiration) + redirection vers page demandée à l'origine
  - `logout()` : end-session URI + purge état local + retour `/login`
  - Login : retour d'URL (`?redirect=`), message « session expirée » si retour erreur
  - tests unitaires des états callback + E2E logout
- **Terminé quand** : parcours login→callback→app et logout complets sur realm local ; états d'erreur couverts par tests.

## Étape 3 — Client API + profil/statut (M5, M7)

- **Fichiers** : `src/services/http/*`, `src/services/{identity,security,project-management}/client.ts`, `src/auth/account.ts`
- **Exigences** : KCF-009, KCF-010, AUR-012, AUR-015, AUR-016, AUR-018, AUR-NFR-005
- **Travaux** :
  - tests MSW/contract des clients identity/security (en attendant OpenAPI — stubs marqués)
  - mapping `AccountLifecycleStatus` → enum complet (OQ-6) + tests de blocage par statut
  - gestion 401→re-login déjà câblée : test E2E token expiré
- **Terminé quand** : clients testés avec réponses simulées ; mapping statuts documenté « À VALIDER » ; blocage UX par statut vérifié.

## Étape 4 — Demande d'accès, guards, états, layout (M10, M11, M12, M13)

- **Fichiers** : `src/pages/authentication/AccessRequest.tsx`, `src/auth/RequireAuth.tsx`, `src/routes/*`, `src/components/common/*`, `src/layouts/**`
- **Exigences** : KCF-013, KCF-014, AUR-012, AUR-014, AUR-019, AUR-021, AUR-022, AUR-NFR-005/007/010
- **Travaux** :
  - `/access-request` : formulaire de demande (nom, e-mail, motif) → stub Identity « contrat à confirmer » ; états succès/erreur ; lien depuis login et depuis blocage compte
  - composants d'états réutilisables (loading/empty/error/forbidden) généralisés au-delà de `ModulePlaceholder`
  - guards : tests par statut ; sitemap/navigation affiné
  - ProfileMenu : déconnexion, lien profil ; Layout : revue a11y de base (focus, contrastes)
- **Terminé quand** : demande d'accès soumettable (stub), guards couverts par tests, états UI réutilisables documentés.

## Étape 5 — Tests, E2E, documentation (transverse, AUR-024)

- **Fichiers** : `e2e/*.spec.ts`, `src/**/*.test.*`, `README.md`, `docs/_index/TRACEABILITY.md`
- **Exigences** : AUR-024, KCF-006/007/011 (critères §9), AUR-NFR-009/010
- **Travaux** :
  - Playwright : login OIDC complet sur realm local, logout, guards, access-request
  - Vitest : callback states, account status mapping, http errors
  - `README.md` : setup complet (Node ≥22, `npm ci`, `docker compose up -d keycloak`, `.env`, comptes démo)
  - mise à jour TRACEABILITY.md à DONE/PARTIEL réel
- **Terminé quand** : `npm run lint && typecheck && test && build && test:e2e` verts en local (Node 26) ; README permet un setup from scratch.

## Hors scope Phase 2 (backend/infra — autres dépôts ou bloqué)

- Contrats OpenAPI Identity/Security/PM (Q-04/OQ-7/OQ-10) — en attente
- Realm KC : thème ASPEN, Google IdP, MFA, politique session (OQ-13/OQ-15)
- KC-INFRA durci : PostgreSQL, volumes, sauvegardes (backend PRD)
- Thème sombre complet (AUR-008) — phase socle, peut être glissé en étape 4 si souhaité
- Domaines métier réels (features) — phase 5, bloquée par OpenAPI

## Risques / points de vigilance

- **Keycloak local = H2 volatile** : realm réimporté à chaque `docker compose up` ; acceptable pour dev, pas pour recette.
- **`VITE_DISABLE_AUTH=true`** : bypass dev — ne jamais en prod (documenté `.env.example`).
- **Tests E2E OIDC** : Playwright devra gérer la redirection Keycloak (page externe `localhost:8080`) — prévoir `storageState` ou parcours complet ; `check-sso` iframe peut être flaky en CI → envisager `VITE_DISABLE_AUTH` + tests unitaires pour la CI, E2E OIDC en local/staging.
- Chaque étape = une PR logique < ~400 lignes (BP-63) ; mise à jour TRACEABILITY.md à chaque module.
