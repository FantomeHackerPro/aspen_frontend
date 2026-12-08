# AGENTS.md — ASPEN frontend

## Contexte

ASPEN est une plateforme web de gestion et simulation de projets. Ce dépôt (`aspen-frontend`) contient **l'unique application frontend React** de la plateforme, construite par adaptation incrémentale du template **Aurora Free React MUI v1.0.0** (MIT, ThemeWagon). Elle consomme trois microservices backend indépendants : **Identity Service**, **Security Service** et **Project Management Service**, plus **Keycloak** (realm `aspen`) pour l'authentification OIDC. Il n'existe pas de frontend par microservice et aucun accès direct aux bases de données. Sources de vérité : `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md` (frontend) et `docs/PRD_ASPEN_Integration_Keycloak_v1_0.md` (Keycloak/backend), plus les deux guides dans `docs/`.

## Pile technique

React 19 · TypeScript 5.9 (strict) · Vite 7 · React Router 7 · MUI 7 + Emotion · Sass (installé, inutilisé) · Iconify · MUI X Data Grid · ECharts · dayjs · **keycloak-js 26** (OIDC PKCE) · **client HTTP `fetch` maison** (`src/services/http`, zéro dépendance) · Vitest + Testing Library + jsdom · Playwright (E2E). npm (lockfile unique — pnpm-lock à supprimer). Pas de Tailwind.

## Commandes

```bash
npm ci              # npm retenu (Q-11) ; lockfile versionné
npm run dev         # vite, port 5005 — requiert Node >= 20.19 ou 22.12+
npm run lint        # eslint . --max-warnings 0
npm run typecheck   # tsc --noEmit (strict activé)
npm run build       # vite build
npm run preview     # vite preview
npm run pretty      # prettier --write .
npm test            # vitest run (unitaire)
npm run test:e2e    # playwright test (E2E)

# Environnement local complet : Keycloak realm « aspen » (docker-compose, :8080)
docker compose up -d keycloak   # realm importé depuis keycloak/aspen-realm.json
# Comptes démo : demo / Demo1234! · admin / Admin1234! · console : admin / admin
# .env : VITE_OIDC_* pointe vers ce realm ; VITE_DISABLE_AUTH=true coupe OIDC (dev UI)
```

## Règles non négociables

1. Le navigateur est un environnement non fiable : l'UI ne remplace jamais l'autorisation backend (AUR-023, SEC-01/02).
2. Aucun secret dans le bundle ; les variables `VITE_*` sont publiques (AUR-NFR-003, SEC-37).
3. Aucun token dans `localStorage`/`sessionStorage` ni dans les logs ; OIDC Authorization Code + PKCE S256, client public, jamais de mot de passe collecté par React (AUR-011, AUR-NFR-004, SEC-16/18).
4. Pas de `dangerouslySetInnerHTML`, `innerHTML`, `eval` ; HTML riche uniquement via DOMPurify avec liste blanche (SEC-06/08).
5. TypeScript strict, pas de `any` ; validation à l'exécution des réponses API aux frontières (BP-06/07/08, SEC-30).
6. Un seul client HTTP commun par service ; gestion explicite de 401/403/404/409/422/5xx et pannes réseau ; pas de retry automatique sur les mutations (AUR-018, BP-23 à BP-26).
7. États loading / empty / error / success / forbidden explicites sur chaque écran API (AUR-022).
8. Thème clair par défaut, thème sombre complet ; tokens ASPEN bleu nuit ; accessibilité WCAG 2.2 AA ; responsive mobile-first (AUR-005 à AUR-009, AUR-021).
9. Réutiliser Aurora avant de créer : consulter `docs/index/aurora-inventory.md` (AUR-004).
10. MUI + Emotion + Sass conservés ; pas de Tailwind ; pas de nouvelle dépendance sans vérification licence/compatibilité et justification écrite (PRD §4.1, BP-66).
11. Aucune donnée de démonstration en production : `src/data/*` et credentials démo uniquement derrière un flag dev (AUR-019).
12. Pas de réécriture globale d'Aurora : adaptation incrémentale, une PR logique < ~400 lignes (PRD §3.3, BP-63).
13. Ne jamais inventer un endpoint, un claim ou un contrat d'API : stub typé marqué « contrat à confirmer » + signalement (protocole §8).
14. Messages d'erreur utilisateur sans détail technique ; jamais de jetons, mots de passe ou données personnelles dans les logs (AUR-NFR-005, SEC-40).
15. Une feature n'importe qu'un autre module via son API publique ; `shared/` ne dépend jamais des features (BP-02).
16. Validation côté client = ergonomie seulement ; le serveur revalide toujours (SEC-30).
17. Pagination, filtrage et tri côté serveur pour les gros volumes ; états partageables dans l'URL (BP-21/28).
18. `npm audit` / scan de secrets (gitleaks) propres avant toute livraison (SEC-34/38, BP-64).
19. Tests écrits avec le code, pas après ; un bug commence par un test de reproduction (BP-56/60, AUR-024).
20. Les conflits entre PRD, guide SEC et guide BP sont tranchés selon la hiérarchie PRD > SEC > BP et consignés dans `docs/index/decisions-and-conflicts.md`.

## Protocole de travail

Pour chaque tâche :

1. Lire `docs/index/00-INDEX.md`, puis `modules.md` pour le module visé.
2. Lire uniquement les exigences AUR/KC, règles BP/SEC et sections sources concernées ; ne pas relire les documents entiers.
3. **Vérifier que les points ouverts bloquants du module sont arbitrés** (`decisions-and-conflicts.md` §b/§b2) ; sinon, interroger avant de coder.
4. Annoncer un plan court : fichiers touchés, exigences couvertes (IDs), règles applicables (IDs).
5. Implémenter par petits incréments (une PR logique, moins de 400 lignes si possible).
6. Écrire les tests avec le code, pas après (scénarios AT-KC concernés compris).
7. Lancer lint, typecheck, tests et build ; corriger avant de conclure.
8. Mettre à jour le statut dans `docs/index/requirements.md` et lister les écarts ou hypothèses restants.
9. Ne jamais inventer un endpoint, un claim, un statut ou un contrat d'API : s'il manque, le signaler et passer par un type + client stub clairement marqué « contrat à confirmer ».

## Index et documentation

- `docs/index/00-INDEX.md` — table des matières et règle d'usage de l'index.
- `docs/index/requirements.md` — les 35 exigences AUR (statuts à jour).
- `docs/index/rules-dev.md` — règles BP-xx (bonnes pratiques).
- `docs/index/rules-security.md` — règles SEC-xx (sécurité).
- `docs/index/modules.md` — modules, routes, dépendances, ordre d'implémentation.
- `docs/index/decisions-and-conflicts.md` — conflits tranchés, questions ouvertes (Q-01 à Q-11 PRD-A ; OPEN-01 à OPEN-12 PRD-KC), dépendances manquantes.
- `docs/index/proposed-backend-conventions.md` — conventions backend Spring Boot proposées, **À VALIDER** avant application.
- `docs/index/aurora-inventory.md` — inventaire classé du code Aurora (RÉUTILISER/ADAPTER/REMPLACER/RETIRER).
- `docs/PROMPT.md`, `docs/PROMPT_KEYKCLOACK.md` — missions et protocoles de référence.

## Structure clé (post-phases 1-5)

- `src/auth/` — `keycloak.ts` (config OIDC), `RequireAuth.tsx` (garde), `account.ts` (statut compte), `types.ts`
- `src/providers/AuthProvider.tsx` — session OIDC, `login`/`logout`/`getAccessToken`
- `src/services/http/` — client fetch typé (`client.ts`, `errors.ts`, `token.ts`) ; `services/{identity,security,project-management}/client.ts` — endpoints = stubs « contrat à confirmer » (Q-04)
- `src/features/<domaine>/index.tsx` — pages métier (squelettes `ModulePlaceholder`)
- `src/routes/` — `paths.ts`, `sitemap.ts` (groupes Général/Travail/Administration + démo dev), `router.tsx` (public `/login`, `/access-request`, `/auth/callback` ; protégé `/app/*` ; démo derrière `import.meta.env.DEV`)
- `src/components/common/ModulePlaceholder.tsx` — état vide « module en cours de livraison »
- `keycloak/aspen-realm.json` + `docker-compose.yml` — realm `aspen` local (client public PKCE, comptes démo) ; **H2 volatile, pas de Postgres** (KC-INFRA à durcir)
