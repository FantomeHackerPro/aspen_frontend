# Décisions et conflits

Hiérarchie de résolution : **1. PRD (§18.1)** > **2. Guide sécurité** > **3. Guide bonnes pratiques**. Un conflit n'est jamais tranché en silence : chaque entrée ci-dessous est consignée avec la décision proposée. Les points non tranchés sont reformulés en questions fermées avec une option par défaut recommandée.

## a) Conflits entre documents

### C-01 — Stockage des jetons : mémoire (PRD) vs cookie HttpOnly / BFF (SEC)

- **PRD** §8 + AUR-NFR-004 : tokens en mémoire autant que possible, aucun token dans localStorage ; keycloak-js comme référence.
- **SEC** §5.1 : cookie `HttpOnly; Secure; SameSite` recommandé, motif BFF gardant les jetons côté serveur.
- **Décision proposée** : suivre le PRD (hiérarchie 1) — keycloak-js, tokens en mémoire, aucune persistance. Le risque XSS résiduel (un script injecté peut lire la mémoire) est traité par SEC-06/SEC-12 (pas d'injection, CSP stricte). Le BFF reste une option d'évolution si le backend expose un point de session — à rouvrir alors.

### C-02 — Bibliothèques non imposées par le PRD : Tailwind, React Hook Form, Zod, TanStack Query

- **PRD** §4.1 : ne rien imposer avant l'audit d'Aurora ; MUI/Emotion/Sass conservés ; Tailwind exclu (§18.1).
- **Constat Aurora** : aucun formulaire-lib (état React + MUI `TextField`), pas de Zod/Yup, pas de TanStack Query, pas de Tailwind, **aucun fichier .scss** (Sass installé mais inutilisé).
- **Décision proposée** :
  - Tailwind : exclu (PRD §18.1) — non négociable.
  - React Hook Form : non retenu pour l'instant ; les formulaires Aurora utilisent l'état React contrôlé. Réévaluer au premier formulaire complexe (demande d'accès, paramètres).
  - Zod (ou équivalent) : retenu **uniquement pour la validation à la frontière des réponses API** (BP-08, SEC-30) — justification écrite à fournir à l'ajout (BP-66).
  - TanStack Query / store serveur : non retenu au bootstrap ; réévaluer en phase 5 si les modules métier multiplicquent les appels (cache, invalidation, dédoublonnage — BP-20).
  - Sass : dépendance conservée (baseline PRD §18.1) mais aucun usage actuel ; ne pas créer de nouveau Sass sans besoin.

### C-03 — Structure de dossiers : PRD §6.1 (`features/` + `services/`) vs BP §2 (`features/` + `shared/`)

- **PRD** §6.1 : `src/{app,routes,layouts,components,features/<domaines>,services/{http,keycloak,identity,security,project-management},theme,hooks,types,utils,assets}`.
- **BP** §2 : `features/<name>/{components,hooks,api,types.ts,index.ts}` + `shared/{ui,hooks,lib,api,config}` ; règle d'import via `index.ts` public.
- **Décision proposée** : la structure PRD §6.1 fait foi pour le niveau racine (`features/` par domaine, `services/` par backend). Les règles BP-02/BP-04 s'appliquent à l'intérieur : chaque `features/<domain>` expose un `index.ts` public ; `services/` joue le rôle de `shared/api` du guide ; `components/` communs = `shared/ui`. Les `utils/`/`helpers/` Aurora existants sont à résorber progressivement (BP-03) sans Big Bang.

### C-04 — CSP : nonce incompatible avec l'hébergement statique Vite

- **SEC** §4.2 : nonce généré par réponse → incompatible avec un hébergement strictement statique ; utiliser des hashs ; vérifier `style-src` avec les CSS-in-JS.
- **Constat** : MUI 7 + Emotion injectent des `<style>` à l'exécution ; `themeOverrides.cssVariables` actif (`data-aurora-color-scheme`).
- **Décision proposée** : CSP livrée par le serveur/CDN (headers), `script-src` par **hashs calculés au build** (plugin Vite dédié à ajouter, justification BP-66), `style-src 'self' 'unsafe-inline'` comme **exception documentée** (injection runtime Emotion/MUI) — à réévaluer avec une extraction statique si possible. Déploiement en `Report-Only` d'abord (SEC-14).

### C-05 — Internationalisation : BP exige zéro chaîne en dur, PRD muet

- **BP** §12 : aucune chaîne en dur, fichiers de traduction, `Intl`, `lang`.
- **PRD** : aucune mention d'i18n ; Aurora contient `LanguageMenu` et `src/data/languages.ts` (UI présente, non fonctionnelle).
- **Décision proposée** : PRD muet → BP applicable en cible, mais pragmatisme MVP : **locale unique `fr`**, chaînes centralisées (fichier de messages ou `t()` minimal) pour permettre une extraction ultérieure ; `Intl` obligatoire pour dates/nombres/devises (BP-55). L'implémentation i18next est différée — question Q-07.

### C-06 — Storybook et ADR : présents dans BP, absents du PRD

- **BP** §14 : Storybook pour les composants partagés, ADR pour les décisions structurantes.
- **PRD** : absent.
- **Décision proposée** : **ADR adoptés** (coût faible, ce fichier en est la première instance) ; **Storybook différé** à la phase 6 ou lors du besoin de documentation des composants — marquer comme Should, réévaluer alors.

### C-07 — État réel d'Aurora vs exigences PRD (écarts de baseline)

**Statut au 2026-12-08 (phase 1, partiellement traité)** :

- `tsconfig.json` : `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` **activés** ; 18 erreurs corrigées ; `tsc --noEmit` propre.
- `eslint.config.mjs` : `@typescript-eslint/no-explicit-any` **réactivé** ; 5 occurrences corrigées (1 cast justifié conservé dans `IconifyIcon.tsx` avec disable ciblé). Règles `react-hooks/*` (exhaustive-deps, set-state-in-effect, preserve-manual-memoization, rules-of-hooks) **toujours désactivées** — ~33 violations à traiter module par module lors de l'adaptation (refactors d'effets à risque sur code démo).
- `src/theme/theme.ts` : `colorSchemes.dark: false` — thème sombre non implémenté (conforme au constat PRD §5.2, à développer, phase 2).
- `src/config.ts` : `defaultAuthCredentials` **supprimé** ; `LoginForm` n'accepte plus de pré-remplissage ni lien d'inscription (accès via Keycloak, AUR-019/013).
- `src/reactjs-social-login.d.ts` : **supprimé** (déclaration morte, paquet absent) ; `SocialAuth.tsx` = boutons factices → flux Keycloak (AUR-013/014, phase 3).
- `pnpm-lock.yaml` : conservé pour l'instant — npm retenu (Q-11), suppression du lockfile pnpm à confirmer.
- `.env.example` créé avec les variables PRD §9.2 ; script `typecheck` ajouté à `package.json`.

**Phase 2 (branding/socle, 2026-12-08)** :

- `index.html` : `lang="fr"`, titre/méta ASPEN, favicon `/aspen.svg` (monogramme provisoire — logo officiel à fournir).
- `Logo.tsx` réécrit (marque + wordmark « aspen », plus de gradients aléatoires) ; footer « © ASPEN » ; liens externes Aurora (`constants.ts`) supprimés avec `PromoCard`/`ProPlanCTA`.
- Thème : `primary` = bleu nuit (`blue[800]`→`blue[950]`), `cssVarPrefix: 'aspen'`, `modeStorageKey: 'aspen-mode'`. Thème sombre toujours `dark: false` — PRD §5.2 « thème sombre à développer ».
- Routes/sitemap : pages démo (users, starter, signup, account, Analytics) **réservées à `import.meta.env.DEV`** ; prod = `Welcome` + login + 404. `src/data/*` reste compilé mais non routé en prod.
- **Bloquant environnement** : Node 21.0.0 < 20.19/22.12 requis par Vite 7 → `npm run dev`/`build` échouent (`crypto.hash is not a function`). Upgrade Node 22 LTS requis.

**Phase 3 (authentification OIDC, 2026-12-08)** :

- `keycloak-js@26.2.5` installé. `src/auth/keycloak.ts` : config depuis `VITE_OIDC_*` (issuer parsé en url+realm, realm `aspen` par défaut), `pkceMethod: 'S256'`, client public sans secret, tokens en mémoire.
- `AuthProvider` (`src/providers/AuthProvider.tsx`) : `check-sso`, statuts `loading/authenticated/unauthenticated/unconfigured`, `VITE_DISABLE_AUTH=true` = bypass dev documenté.
- Routes : public `/login`, `/access-request`, `/auth/callback`, `/404` ; protégé `/app/*` sous `RequireAuth` (redirige `/login`, bloque `pending/suspended/disabled`). `/` → redirect `/app`.
- `LoginForm` = déclencheur OIDC (plus de mot de passe) ; `SocialAuth`/`SignupForm`/`Signup` supprimés ; `ProfileMenu` branché sur le vrai utilisateur + `logout()` Keycloak.
- `fetchAccountStatus` = stub « contrat à confirmer » (Q-04) — retourne `active` tant que `VITE_IDENTITY_API_BASE_URL` est absent.
- **À valider** : realm/client Keycloak réels, `VITE_OIDC_REDIRECT_URI` = URL de callback, refresh token silencieux (`silentCheckSso`) non activé — à tester enrealm de test (PRD §13).

**Phase 4 (couche API, 2026-12-08)** :

- `src/services/http/` : client `fetch` typé (zéro dépendance) — `createHttpClient(baseUrl)`, `ApiError`/`NetworkError`, `X-Correlation-ID` (`crypto.randomUUID`), timeout 30s (`AbortSignal.timeout`), Bearer via registre `setAccessTokenProvider` (enregistré par `AuthProvider`), 401 → `setUnauthorizedHandler` → re-login Keycloak, retry **uniquement** GET/HEAD opts-in (`retries`, max 2, backoff 300ms).
- Clients par service : `services/identity` (`getAccountStatus`, `getMyProfile`), `services/project-management` (base seule). **Security Service retiré** : le frontend ne communique plus avec ce service (décision produit — autorisation gérée côté backend/Keycloak). Endpoints = **stubs « contrat à confirmer »** (Q-04) ; `auth/account.ts` consomme `identityClient` quand `VITE_IDENTITY_API_BASE_URL` est défini.
- `AbortSignal.any` utilisé (timeout + abort externe) — vérifier compat navigateurs cibles (baseline moderne OK).

**Phase 5 partielle (squelette domaines, 2026-12-08)** :

- `src/features/` créé selon PRD §6.1 : `identity`, `organizations`, `projects`, `planning`, `resources`, `finance`, `execution`, `reporting`, `administration` — chaque domaine = `index.tsx` avec pages placeholder.
- `ModulePlaceholder` (`components/common`) : état « module en cours de livraison » + mention contrat API — aucune donnée fictive (AUR-019/022).
- Routes `/app/*` alignées PRD §7 : `profile`, `preferences`, `organizations(/:id)`, `projects(/:projectId(/planning|resources|finance|execution))`, `reports`, `admin(/:section)` — toutes sous `RequireAuth`.
- Sitemap restructuré en 3 groupes (Général / Travail / Administration) + groupe démo `import.meta.env.DEV`.
- **Bloqué** : implémentation réelle des domaines → nécessite les OpenAPI (Q-04).

**Phase 6 (qualité/livraison, 2026-12-08)** :

- `npm audit fix` : 29 → **7 vulnérabilités modérées** (toutes dev-only, chaîne `typescript-eslint`/`minimatch` ; le fix = downgrade cassant de l'eslint-plugin → **accepté et documenté**). `echarts` bumpé 6.0.0→6.1.0.
- Tests : Vitest 5 + RTL + jsdom (`vitest.config.ts`, `src/test/setup.ts`) — `client.test.ts` (10 cas : headers, params, mapping erreurs, 401, retry GET-only, pas de retry mutations), `RequireAuth.test.tsx` (4 cas), `ModulePlaceholder.test.tsx`. Playwright (`playwright.config.ts`, `e2e/smoke.spec.ts` ×3). `e2e/` + configs ajoutés au `tsconfig` (CAS projet ESLint).
- CI : `.github/workflows/ci.yml` — job `quality` (lint, typecheck, test, build) + job `e2e` (chromium), Node 22.
- `AGENTS.md` mis à jour (pile réelle, commandes, structure).
- **Non vérifié localement** : `npm test`, `npm run test:e2e`, `npm run build` — Node 21.0.0 incompatible (`crypto.hash`) → CI ou upgrade Node 22 LTS requis.
- **DRS** : `environment.yaml` à créer après `devin.exe auth login`.

### C-08 — `localStorage` dans `src/lib/utils.ts`

- `getItemFromStore`/`setItemToStore` utilisent `localStorage` par défaut ; `SettingsProvider` y lit `sidenavCollapsed`/`fontFamily` ; MUI `modeStorageKey="aurora-mode"` y stocke le schéma de couleur.
- **Décision proposée** : conforme à SEC-28/29 pour des **préférences non sensibles** (thème, UI). Règle : ces helpers ne doivent jamais recevoir de token ni de donnée personnelle ; à documenter dans `aurora-inventory.md` et garder sous surveillance en revue (AUR-NFR-004).

### C-09 — Autorité du blocage de compte : frontend (PRD-A) vs backend (PRD-KC §6.4)

- **PRD-A** AUR-012 : le frontend vérifie l'état du compte via Identity après login et bloque les espaces protégés.
- **PRD-KC** §6.4 + KC-F-009 : Keycloak authentifie, **Identity Service (backend) fait autorité** ; le contrôle doit être appliqué côté backend, pas uniquement dans React.
- **Décision proposée** (hiérarchie PRD-KC §6.4 = exigence de sécurité) : le **backend bloque** ; le frontend ne fait qu'améliorer l'expérience (garde `RequireAuth` + page `/access-request`). Le statut affiché vient d'Identity, jamais du token seul. Implémenté côté front ; blocage backend = KC-ACCOUNT-STATUS (hors dépôt).

### C-10 — Énumération des statuts de compte ASPEN

- **PRD-A** AUR-012 : `pending/suspended/disabled`.
- **PRD-KC** OPEN-07 : `PENDING, APPROVED, REJECTED, SUSPENDED, DISABLED, PROVISIONING_FAILED`.
- **Constat** : les deux ensembles coexistent — `pending/suspended/disabled` (frontend) est un sous-ensemble UX des statuts métier complets.
- **Décision proposée** : le frontend mappe tout statut non `APPROVED`/`active` vers un blocage UX générique ; l'énumération canonique et les transitions restent à définir côté Identity (OPEN-07). Ne pas inventer de statuts dans le code frontend — le type `AccountLifecycleStatus` est un stub « contrat à confirmer ».

### C-11 — Audience du token JWT (OPEN-04)

- **PRD-KC** §9 : `aud` = « l'API cible **ou** la stratégie d'audience documentée » — non tranché.
- **Constat** : 3 API (ID, SEC, PM) + un frontend → audience unique `aspen-api` ou une par service ? Impacte les clients HTTP (claim `aud` attendu par service) et les mappers Keycloak.
- **Décision proposée** : **audience commune `aspen-api`** (mapper déjà présent dans `keycloak/aspen-realm.json`) si les 3 services partagent les mêmes règles de confiance ; sinon une audience par service. À arbitrer avec l'équipe backend avant KC-RESOURCE-SERVER — **bloquant pour les 3 services**.

### C-12 — Renouvellement de session et cookies tiers (OPEN-11)

- **PRD-KC** OPEN-11 : politique de révocation sessions/refresh/access tokens non définie ; §6.5 : indisponibilité KC ≠ expiration.
- **Constat** : `AuthProvider` utilise `updateToken` ; renouvellement silencieux via `onTokenExpired` (keycloak-js replanifie à l'expiration) ; `silentCheckSso`/iframe non activé (cookie tiers, souvent bloqué par Safari/navigateurs stricts).
- **Décision proposée** : refresh token en mémoire + `updateToken(minValidity)` avant expiration ; si échec → redirect login complet (pas d'iframe). Révocation : session KC = source de vérité (§6.5), access tokens courts (~5 min). À valider avec la stratégie backend (KC-S-012 rotation).

### C-13 — Bibliothèque OIDC React (OPEN-03)

- **PRD-KC** OPEN-03 : bibliothèque à valider + évaluer un BFF ; PRD-A référence keycloak-js.
- **Constat** : `keycloak-js@26.2.5` **déjà installé et intégré** (phase 3) ; tokens en mémoire (C-01).
- **Décision proposée** : conserver `keycloak-js` (décision de fait, compatible PRD-A) ; **BFF à évaluer en phase 6** si l'UX logout/refresh ou la CSP le justifient — sinon rester sur tokens mémoire. Marquer OPEN-03 « partiellement arbitré ».

### C-14 — Alignement sur le guide `INTEGRATION_KEYCLOAK.md`

- **Constat** : le guide propose un nommage différent du dépôt — clients `frontend-react`/`security-service`, rôles `aspen_user`/`security.*`, ports 5173/8081, audience `security-service`. Le dépôt utilise `aspen-frontend`/`aspen-api` (audience commune, OPEN-04) sur le port 5005.
- **Décision** :
  - **Rôles realm alignés** sur le guide dans `keycloak/aspen-realm.json` : `aspen_user`, `security.role.read`, `security.role.manage`, `security.permission.manage` (le frontend ne s'en sert pas pour l'UI ; `AuthUser.roles` reste informatif).
  - **Clients, audience et port conservés** (`aspen-frontend`/`aspen-api`, port 5005) — cohérents avec OPEN-04 ; le nommage clients/ports du guide est un `[HYPOTHÈSE À VALIDER]` qui exigerait une coordination backend et ne doit pas être appliqué sans arbitrage.
  - **Google IdP** : entrée `identityProviders[google]` ajoutée au realm (identifiants Google à remplacer) ; frontend `loginWithIdp('google')` + bouton gated `VITE_OIDC_GOOGLE_ENABLED` (AUR-013, KC-F-012).
  - **Scope OIDC** `openid profile email` et **renouvellement silencieux** (`onTokenExpired`) ajoutés à `keycloak.init`.
- **Constat de validation E2E (2026-12-10)** : un **second Keycloak** (projet voisin `Desktop\aspen-keycloack`) écoute déjà sur **:8080** avec le client **`frontend-react`** et les **Direct Access Grants désactivés**. Cela **confirme la nécessité d'arbitrer** le nommage client et de figer un port unique (le `:8080` du dépôt est en conflit). Pour valider sans écraser ce projet, les E2E ont été exécutés contre le realm **de ce dépôt** dans un conteneur jetable sur **:8081** (résultat : 6/6 verts) — aucune modification du projet voisin.
- **Constat E2E (2026-12-12)** : `npm run test:e2e` → smoke 3/3 verts ; les 2 tests OIDC échouent car le Keycloak local (:8080, conteneur `aspen-keycloak`) **rejette les identifiants `demo`** (« Invalid username or password », realm `aspen` joignable mais utilisateurs absents — H2 volatile). Le test obsolète « login classique (grant password) » a été **retiré** d'`e2e/oidc.spec.ts` (flux supprimé en C-15) et le parcours de login factorisé. À débloquer : réimporter le realm (`keycloak/aspen-realm.json`) ou recréer l'utilisateur `demo`.


### C-15 — Connexion classique par grant `password` : RÉSOLU (Option B — SSO OIDC seul)

- **Conflit** : AUR-011 (« Login = OIDC Authorization Code + PKCE », critère « Aucun mot de passe collecté par le frontend ASPEN »), AGENTS 3 et guide SEC §5.2 interdisent au frontend de collecter un mot de passe. Le PRD-KC (D1, §6.1) demande au contraire un flux de connexion classique e-mail/mot de passe.
- **Arbitrage initial** (QCM ÉTAPE 1) : le grant `password` (Direct Access Grants) avait été **retenu** ; le frontend collectait l'e-mail et le mot de passe (`src/auth/password-grant.ts`, branche `classic` d'`AuthProvider`, formulaire `LoginForm`).
- **Arbitrage révisé (2026-12-10, protocole `PROMPT_INTEGRATION_FRONTEND_BACKEND.md` — OI-1)** : décision **Option B — standardiser sur le SSO OIDC seul**. Le PRD FE-BE interdit deux parcours d'authentification contradictoires actifs par défaut ; la sécurité (AUR-011, SEC §5.2) est retenue.
- **Mise en œuvre (Option B)** : suppression de `src/auth/password-grant.ts` (+ test) et des exports `oidcBaseUrl`/`oidcClientId` ; retrait de `loginWithPassword`, de la session classique (`classicSession`) et du mode d'authentification (`authMode`) d'`AuthProvider` ; retrait du formulaire e-mail/mot de passe de `LoginForm` (bouton Keycloak + Google conservés) ; retrait de `AuthError`/`AuthErrorCode` ; handler 401 → **une seule** reconnexion SSO ; nettoyage `.env.example`.
- **Conséquence** : AUR-011 revient à **fait** (aucun mot de passe collecté par React). `directAccessGrantsEnabled` peut rester désactivé sur le client `aspen-frontend`.

## b) Points à arbitrer du PRD §18.2 — reformulés en questions fermées

| # | Question fermée | Options | Défaut recommandé |
|---|---|---|---|
| Q-01 | Le frontend est-il servi sur un domaine/sous-domaine dédié avec reverse proxy SPA fallback ? | a) sous-domaine dédié `app.*` ; b) même domaine que les API ; c) autre | **a)** sous-domaine dédié, proxy avec fallback `index.html` (PRD §14) |
| Q-02 | Quelle bibliothèque OIDC ? | a) `keycloak-js` direct ; b) `react-keycloak-js` ; c) autre | **a)** `keycloak-js` (référence PRD §4.1), fine couche React maison ; `react-keycloak-js` en alternative |
| Q-03 | Comportement à l'expiration de session ? | a) `updateToken` silencieux + redirect KC si échec ; b) iframe silent-check ; c) déconnexion directe | **a)** `updateToken(minValidity)` puis redirect OIDC (simple, pas d'iframe tiers) |
| Q-04 | Les contrats OpenAPI des 3 services sont-ils disponibles pour générer les types ? | a) oui, générer types client ; b) non, types manuels depuis doc ; c) partiel | **c)** en attendant : types manuels + stubs « contrat à confirmer » ; génération dès OpenAPI disponible. **Màj** : OpenAPI PM reçu (`project-management.json`) — client `services/project-management` aligné (lectures + écritures) ; restent Security (retiré du périmètre frontend — contrat non nécessaire) ; OpenAPI Identity reçu (`identity-docs.json`) — client `services/identity` aligné (identities/me, profil pro, contacts, certifications, préférences, sessions, admin) |
| Q-05 | Modèle de permissions frontend et fréquence de rafraîchissement ? | a) endpoint dédié au login + cache session ; b) fetch à chaque navigation ; c) refresh sur 403 | **a)** fetch au login + re-fetch sur 403 et changement de rôle ; cache en mémoire uniquement |
| Q-06 | Persistance des préférences de thème ? | a) localStorage seul ; b) profil Identity seul ; c) local + sync Identity | **a)** localStorage (non sensible, SEC-28) ; **c)** si ID expose un contrat préférences en phase 5 |
| Q-07 | Bibliothèque et convention de formulaires/validation ? | a) état React + validation submit (statu quo Aurora) ; b) React Hook Form + Zod ; c) autre | **a)** pour l'existant, **b)** à réévaluer au premier formulaire complexe ; Zod aux frontières API dans tous les cas |
| Q-08 | Gestion d'état global et cache serveur ? | a) état local + contexte minimal, pas de cache serveur ; b) TanStack Query ; c) autre | **a)** au bootstrap ; **b)** réévaluer en phase 5 si besoin de cache/invalidations (BP-20) |
| Q-09 | Accessibilité, navigateurs, seuils de performance ? | a) WCAG 2.2 AA, navigateurs récents (2 dernières versions), budgets LCP≤2,5s/INP≤200ms/CLS≤0,1 ; b) autre | **a)** — aligné BP §8/§9 et PRD §5.3/§11 |
| Q-10 | Pipeline CI/CD, hébergement, monitoring ? | a) GitHub Actions + hébergement statique + Sentry ; b) autre | **a)** CI = lint/typecheck/tests/build/audit (BP-64) ; Sentry + RUM (BP-70) ; hébergeur exact à confirmer avec l'infra |
| Q-11 | Gestionnaire de paquets unique ? | a) npm (package-lock) ; b) pnpm (pnpm-lock) ; c) supprimer les deux et régénérer | **a) npm — tranché le 2026-12-08** : pnpm non installé dans l'environnement, `npm ci` validé (411 paquets). `pnpm-lock.yaml` à supprimer une fois la décision actée (fichier suivi git, suppression à confirmer). Audit npm : 29 vulnérabilités (1 critique) à traiter — cf. SEC-34. **Mise à jour** : `npm audit fix` → 7 modérées restantes (dev-only) |

## b2) Points ouverts PRD-KC (OPEN-01…12) — reformulés en questions fermées

| # | Question fermée | Options | Défaut recommandé | Bloque |
|---|---|---|---|---|
| OPEN-01 | Version Keycloak et stratégie de mise à niveau ? | a) KC 26.x épinglé (déjà en local) ; b) autre LTS | **a)** 26.x — image `quay.io/keycloak/keycloak:26.0` déjà en place ; documenter upgrades | KC-INFRA, KC-NF-008 |
| OPEN-02 | Domaines/URL du realm par env + TLS/proxy ? | a) sous-domaine dédié + proxy TLS ; b) même domaine ; c) autre | **a)** — requis pour KC-S-008 et redirect URIs multi-env | KC-INFRA, KC-REALM, AUR-025 |
| OPEN-03 | Bibliothèque OIDC + stockage tokens + BFF ? | a) keycloak-js + mémoire ; b) keycloak-js + BFF ; c) autre lib | **a)** — déjà implémenté (C-13) ; réévaluer BFF en phase 6 | authentication, C-01 |
| OPEN-04 | Audiences exactes des 3 API + mapping claims/rôles/scopes ? | a) audience commune `aspen-api` ; b) audience par service ; c) mixte | **a)** si confiance partagée — mapper déjà créé ; **à trancher avec backend** | KC-REALM, KC-RESOURCE-SERVER, services/* |
| OPEN-05 | Permissions exactes du client Admin REST Identity ? | a) realm-management minimal (users/groups lecture+écriture ciblée) ; b) plus large | **a)** — à définir avec l'équipe ID ; à documenter dans KC-REALM | KC-IDENTITY-ADMIN |
| OPEN-06 | Mécanisme de réception des événements KC (livraison, auth, reprise, dédup) ? | a) events SPI → file/HTTP ; b) polling Admin API ; c) Kafka/autre | **b) polling périodique Admin API** (simple, pas d'infra event) ou **a)** si broker déjà présent — à trancher avec infra | KC-EVENTS-AUDIT |
| OPEN-07 | Statuts ASPEN canoniques + comportements PENDING/APPROVED/REJECTED/SUSPENDED/DISABLED/PROVISIONING_FAILED ? | a) enum complet §18 PRD-KC ; b) sous-ensemble frontend | **a)** enum complet côté Identity ; frontend = blocage générique (C-10) | KC-ACCOUNT-STATUS, identity/profile, `/access-request` |
| OPEN-08 | Approbateurs, données, notifications, délais, expiration des demandes d'accès ? | a) rôle admin ASPEN + notification e-mail + expiration 7j ; b) autre | **a)** — à confirmer avec le métier | KC-ACCESS-REQUEST |
| OPEN-09 | Règles MFA par catégorie d'utilisateurs ? | a) MFA pour admins seulement ; b) tous ; c) désactivé | **a)** admins d'abord, extension ensuite — KC-F-018 (Should) | KC-REALM (différé) |
| OPEN-10 | Durées de conservation sessions, IP, User-Agent ? | a) IP/UA 90j, sessions KC natives ; b) autre | **a)** — à aligner avec politique RGPD/rétention ASPEN | KC-EVENTS-AUDIT, KC-S-013 |
| OPEN-11 | Politique révocation sessions/refresh/access tokens ? | a) access 5min + refresh 30min + `updateToken` ; b) sessions longues | **a)** — cf. C-12 ; à valider backend | authentication, KC-REALM |
| OPEN-12 | HA, sauvegarde, restauration, supervision en prod ? | a) mono-instance + backups Postgres testés ; b) cluster | **a)** pour le MVP — à confirmer avec l'infra | KC-INFRA |

## c) Dépendances externes manquantes (PRD §16)

| Dépendance | Éléments à obtenir/valider | Bloque |
|---|---|---|
| Keycloak | URL realm, client ID **public**, redirect URIs, post-logout URI, scopes, claims, audience, paramètres de session, thème ASPEN des pages KC | AUR-011 à AUR-014 (phase 3) ; KC-F-001/004/005/020 ; OPEN-02/04/11 |
| Keycloak (infra) | Version épinglée (KC 26.x local), PostgreSQL dédiée + volume + sauvegardes, réseau privé, TLS/proxy hors local, stratégie événements (OPEN-06) | KC-INFRA, KC-NF-001/004/008, AT-KC-012 ; OPEN-01/02/06/12 |
| Keycloak (Admin REST) | Permissions exactes du client technique Identity (realm-management), secrets par env sécurisé, opérations idempotentes | KC-IDENTITY-ADMIN, KC-F-010/011 ; OPEN-05 |
| Google Cloud | Projet OAuth, client ID/secret, URI de redirection Keycloak, procédure de liaison sécurisée | KC-F-012/013/014, AT-KC-006/007/008 ; OPEN-08 |
| Contrat claims/JWT | `iss`, `sub`↔`user_identity.id`, `aud` (OPEN-04), `azp`, `jti`, mapping rôles/scopes | KC-RESOURCE-SERVER, KC-F-007/009 ; bloque les 3 API |
| Identity Service | Endpoints profil / état du compte / préférences / demande d'accès, modèles d'erreur, enum statuts (OPEN-07), workflow approbation | AUR-012, AUR-015, KC-F-008/009/014 ; Q-04, OPEN-07/08 |
| Security Service | Contrat de récupération permissions/capacités, périmètre des ressources, erreurs, stratégie cache/refresh, comportement fail closed | AUR-016, KC-S-011, AT-KC-014 ; Q-05 |
| Project Management Service | OpenAPI complet : organisations, invitations, adhésions, projets, WBS, dépendances, calendriers, ressources, finances, exécution, rapports | AUR-017 (phase 5) — **bloquant majeur** |
| Infrastructure | Domaines, HTTPS, reverse proxy (fallback SPA), CORS, configuration environnements, hébergement statique, pipeline CI/CD, monitoring, rétention logs | AUR-025, NFR-008, KC-S-008/013, KC-NF-005 ; Q-01, Q-10, OPEN-02/10/12 |
| Aurora | Licence MIT confirmée (`LICENSE.md`, ThemeWagon) ; archive source exacte ; limites d'utilisation de la version Free | AUR-001, AUR-004 (phase 1) — licence déjà vérifiée localement |

## Points détectés en plus (hors §18.2)

- **Chemins sources** : `PROMPT.md` cite `docs/references/*` ; les documents sont en réalité à la racine de `docs/`. Décision : conserver les chemins réels dans toutes les références (ce fichier inclus). À corriger dans `PROMPT.md` ou déplacer les sources si souhaité.
- **Route `/reports`** : PRD §7 liste `/reports` en plus de `/app/projects/:projectId/execution` sans préciser le préfixe `/app` — à confirmer lors de la phase 5 (défaut : `/app/reports` pour cohérence avec l'espace authentifié).
- **`getItemFromStore`/`setItemToStore`** (`src/lib/utils.ts`) : helpers `localStorage` génériques — s'assurer qu'ils ne servent jamais à des tokens/données personnelles (SEC-28) ; envisager de les renommer/restreindre aux préférences UI.
