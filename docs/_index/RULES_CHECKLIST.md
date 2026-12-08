# RULES_CHECKLIST — Checklist consolidée des règles vérifiables

Checklist dédupliée issue des guides BP (`docs/index/rules-dev.md`, BP-01…70) et SEC (`docs/index/rules-security.md`, SEC-01…44). Chaque case référence ses IDs sources. Détail, indicateurs **[AUTO]**/**[REVUE]** et contrôles concrets : voir les fichiers sources. Ne jamais renuméroter les IDs.

## Sécurité — fondements

- [ ] Le navigateur est non fiable : aucune autorisation/décision métier côté frontend (SEC-01, SEC-02, KCF-014, AUR-023)
- [ ] Aucun secret (clé, mot de passe, client_secret, jeton de service) dans le code, le bundle ou `.env` exposé (SEC-03, SEC-37, KCF-004, AUR-NFR-003)
- [ ] Scan de secrets en CI (gitleaks/trufflehog ou équivalent) (SEC-38)
- [ ] Menaces modélisées pour les fonctionnalités sensibles : auth, session, données personnelles (SEC-04)
- [ ] Dépendances : lockfile versionné, versions épinglées, audit régulier, pas de `latest` (SEC-34, SEC-35, BP-66 à BP-69, AUR-NFR-002)

## XSS et rendu

- [ ] Échappement JSX jamais désactivé ; pas de `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `document.write` (SEC-05, SEC-06, SEC-42)
- [ ] Texte inséré via `textContent` ; HTML riche uniquement via DOMPurify + liste blanche (SEC-07, SEC-08)
- [ ] Schémas d'URL dynamiques filtrés (`https:`/`mailto:`/`tel:` ; refus `javascript:`/`data:`) (SEC-10, SEC-32)
- [ ] Liens externes `target="_blank"` avec `rel="noopener noreferrer"` ; `postMessage` avec origine explicite et validation (SEC-33)

## CSP et en-têtes HTTP

- [ ] CSP par hashs (hébergement statique Vite — pas de nonce), `'unsafe-inline'` scripts banni sauf justification écrite ; `style-src` exception Emotion/MUI documentée (SEC-12, SEC-13)
- [ ] CSP déployée d'abord en `Report-Only` puis mode bloquant (SEC-14)
- [ ] `connect-src` limité aux API utilisées (inclut l'origine Keycloak) (SEC-15)
- [ ] En-têtes : HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`/`frame-ancestors`, `Cache-Control: no-store` pages authentifiées (SEC-24, SEC-26, SEC-27)
- [ ] HTTPS obligatoire hors local ; aucun contenu mixte (SEC-24, PRD-KCF §8)
- [ ] Aucune donnée sensible dans les URL (logs, `Referer`) (SEC-25)

## OIDC / authentification / session

- [ ] Authorization Code Flow + **PKCE S256** ; jamais Implicit (KCF-001, SEC-16)
- [ ] `state` et `nonce` validés ; retours invalides rejetés (KCF-006, SEC-16)
- [ ] Bibliothèque OIDC éprouvée (`keycloak-js`), protocole/crypto jamais réimplémentés ; `redirect_uri` enregistrées exactement (SEC-17)
- [ ] Client SPA **public** : aucun `client_secret` nulle part (KCF-004, SEC-02/KC-S-002)
- [ ] Tokens en **mémoire** par défaut ; jamais `localStorage`/`sessionStorage` pour les tokens (KCF-008, AUR-NFR-004, SEC-18, SEC-28)
- [ ] Access token Keycloak en `Authorization: Bearer` sur les appels API ; **jamais de token Google** vers les APIs ASPEN (KCF-009, KCF-012)
- [ ] Logout OIDC réel (end-session endpoint + post-logout URI autorisée) + nettoyage complet de l'état local (stores, caches) (KCF-011, SEC-21)
- [ ] JWT : aucune donnée sensible dedans ; jamais de confiance à un JWT décodé côté client pour autoriser ; durée courte (SEC-19)
- [ ] Redirect URIs, web origins, post-logout URIs : allowlist explicite par environnement, documentée dans `.env.example` (KCF-005)
- [ ] Aucun token complet ni code d'autorisation dans les logs, erreurs ou télémétrie (PRD-KCF §8, SEC-40)

## Stockage navigateur

- [ ] Pas de données sensibles (tokens longue durée, données personnelles) dans `localStorage`/`sessionStorage`/IndexedDB/cache SW (SEC-28)
- [ ] Stockage local : données minimales, durée de vie, purge à la déconnexion ; `sessionStorage` préféré pour le temporaire (SEC-29)
- [ ] Préférences non sensibles (thème, UI) admises en localStorage — helpers `src/lib/utils.ts` sous surveillance (SEC-28, cf. `aurora-inventory.md`)

## Validation et entrées

- [ ] Validation côté client = ergonomie seulement, toujours redoublée serveur ; validation à la perte de focus/soumission, pas à chaque frappe (SEC-30, BP-52)
- [ ] Messages d'erreur précis près du champ + `aria-describedby` ; `autocomplete`/`inputmode`/`required`/`pattern` appropriés (BP-53)
- [ ] Bouton de soumission désactivé pendant l'envoi ; saisies conservées en cas d'erreur (BP-54)
- [ ] Paramètres d'URL et `location.hash` traités comme non fiables ; redirections internes uniquement (SEC-32, BP-21)
- [ ] Uploads : contrôle MIME/taille côté client (UX), contrôle décisif serveur (SEC-31)

## Client API

- [ ] Client HTTP centralisé par service ; jamais de `fetch` dispersé dans les composants (BP-23, BP-24, AUR-018)
- [ ] Fonctions typées par ressource ; réponses validées à la frontière (jamais de confiance aveugle au format) (BP-24, BP-29)
- [ ] États loading/error/success/empty gérés systématiquement ; timeouts et annulation (`AbortController`) (BP-25, AUR-022)
- [ ] Pas de retry automatique sur les mutations ; retry backoff uniquement idempotent (BP-26, PRD-A §9.1)
- [ ] Gestion explicite 401/403/404/409/422/5xx + pannes réseau ; 401 → re-login (AUR-018)
- [ ] Pagination/filtrage/tri côté serveur pour les gros volumes ; état partageable dans l'URL (BP-28, BP-21)
- [ ] Jamais de données de démonstration présentées comme réelles en production (AUR-019, PRD-A §9.1)

## Erreurs et journalisation

- [ ] Messages utilisateur génériques sans détail technique ; jamais de stack traces/SQL/infrastructure (SEC-40, BP-31)
- [ ] Jamais de mots de passe, jetons, données personnelles dans console/Sentry/analytique ; scrubbing activé (SEC-40)
- [ ] Error Boundaries par zone ; pages 404/403/erreur serveur/hors-ligne dédiées (BP-30, BP-32)
- [ ] Erreurs attendues (validation, 404, 401) distinguées des inattendues ; inattendues loggées avec contexte anonymisé (BP-31)

## UI, accessibilité, responsive

- [ ] Objectif WCAG 2.2 AA ; HTML sémantique ; éléments cliquables = `button`/`a` ; `alt`/`label` corrects ; erreurs annoncées (`aria-live`) (BP-41, BP-42, AUR-NFR-010)
- [ ] Navigation clavier complète : ordre tabulation, focus visible, pas de piège, focus géré dans modales et au changement de route (BP-43)
- [ ] Contrastes 4,5:1 / 3:1 ; jamais d'information par la seule couleur (BP-44)
- [ ] `prefers-reduced-motion` et `prefers-color-scheme` respectés (BP-45)
- [ ] Mobile-first, breakpoints basés sur le contenu ; unités relatives ; Flexbox/Grid (BP-47, BP-48)
- [ ] Design tokens CSS (couleurs, espacements, typo) ; une seule stratégie de style (MUI/Emotion + Sass ; **pas de Tailwind**) ; pas d'`!important` (BP-49, BP-50, PRD-A §4.1/§18.1)
- [ ] Thème clair par défaut + thème sombre complet (pages, menus, formulaires, tableaux, graphiques) ; bascule sans rechargement (AUR-007/008/009, BP-51)

## Formulaires et internationalisation

- [ ] Convention formulaires/validation respectée (état React actuel ; RHF/Zod à réévaluer — cf. `decisions-and-conflicts.md`) (BP-52, Q-07)
- [ ] `Intl` pour dates/nombres/devises ; `lang` sur `<html>` ; chaînes centralisées (pas de chaîne en dur en cible) (BP-55, C-05)

## Performance

- [ ] Cibles CWV : LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 ; budget de perf en CI (BP-33, BP-40)
- [ ] Lazy loading des routes/composants lourds ; analyse bundle ; images optimisées ; polices `font-display: swap` (BP-34 à BP-37)
- [ ] Mémoïsation ciblée après mesure ; virtualisation longues listes ; debounce/throttle (BP-38)

## Tests

- [ ] Pyramide : unitaires + composants (Testing Library, requêtes par rôle/texte) + intégration (MSW) + E2E (Playwright) + a11y (axe) (BP-56, BP-57, BP-58)
- [ ] Tests déterministes et indépendants ; réseau simulé via MSW (BP-58)
- [ ] Cas limites et parcours critiques couverts ; bug = test de reproduction d'abord (BP-59, BP-60)
- [ ] Flux OIDC testé : succès, annulation, erreur, expiration, logout ; états 401/403/404/409/422/5xx (PRD-A §13, SEC-16)
- [ ] Non-régression des composants Aurora réutilisés ; thèmes clair/sombre + responsive testés (PRD-A §13)

## Git, revue, livraison

- [ ] Branches courtes, commits conventionnels, PR petites (< ~400 lignes) avec plan de test (BP-63)
- [ ] CI par PR : install reproductible, lint + `tsc --noEmit`, tests, build + budget taille, audit deps, E2E/a11y sur preview (BP-64)
- [ ] TypeScript `strict`, pas de `any` non justifié, ESLint + Prettier, hooks Git (BP-06 à BP-14)
- [ ] Documentation : README, ADR pour décisions structurantes, TSDoc API publiques ; commentaires = le *pourquoi* (BP-62)
- [ ] Nouvelle dépendance : justification écrite (taille, maintenance, licence, alternatives) (BP-66, PRD-A §4.1)
- [ ] Observabilité : Sentry + source maps privées, RUM Web Vitals, analytique respectueuse RGPD (BP-70, SEC-41)
- [ ] SAST/SCA/scan secrets à chaque PR ; DAST sur preview ; revue avec section sécurité (SEC-43, SEC-44)

## Non applicable (SPA React statique)

- SSR/SSG/ISR, routes API serveur, `_server actions_` (Next/Nuxt) — artefact statique Vite (PRD-A §14)
- `v-html`/`[innerHTML]`/`bypassSecurityTrust*`/`{@html}` — équivalent React = `dangerouslySetInnerHTML` (SEC-06/42)
- CSRF par cookie de session — auth par `Authorization: Bearer` en mémoire ; mutations protégées côté backend (SEC-22)
- Cookie `HttpOnly`/BFF (SEC-18) — écart consigné (C-01) ; réactiver si BFF retenu
- MFA/passkeys et rate-limit — côté Keycloak/backend ; frontend = parcours + logout uniquement (SEC-20/21)
- Tailwind CSS — exclu par PRD-A §4.1/§18.1