# Exigences ASPEN (issues du PRD §10 et §11)

Une ligne par exigence. Références : `PRD §x` = `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md`, `BP-xx` = `rules-dev.md`, `SEC-xx` = `rules-security.md`. Mettre à jour la colonne **Statut** à chaque tâche.

Statuts : `à faire` / `en cours` / `fait`. Phases : PRD §15 (1 audit/bootstrap → 6 qualité/livraison).

| ID | Résumé | Priorité | Critère d'acceptation | Module(s) | Phase | Statut | Règles BP/SEC applicables |
|---|---|---|---|---|---|---|---|
| AUR-001 | Aurora Free React MUI v1.0.0 = socle frontend commun de tout ASPEN | Must | Une seule application frontend ASPEN créée à partir du template | app/core | 1 | en cours | BP-01, BP-02 ; SEC-01 |
| AUR-002 | Frontend dans un dépôt indépendant des 3 microservices | Must | `aspen-frontend` se construit/déploie indépendamment | app/core | 1 | fait | BP-64, BP-67 |
| AUR-003 | Domaines fonctionnels organisés dans une application React unique | Must | Identité, Security et Project Management accessibles via la même navigation | app/core, tous domaines | 1–5 | à faire | BP-01, BP-02 |
| AUR-004 | Réutiliser les composants/layouts Aurora pertinents avant de développer des équivalents | Must | Inventaire de réutilisation établi, duplications injustifiées évitées | transverses | 1 | en cours | BP-15, BP-16 ; `aurora-inventory.md` |
| AUR-005 | Remplacer toute identité de marque Aurora par l'identité ASPEN | Must | Logo, nom, favicons, titres et métadonnées = ASPEN | transverses (branding), layouts | 2 | fait (index.html, favicon `aspen.svg`, Logo, footer, package name ; logo officiel ASPEN à fournir) | BP-49 |
| AUR-006 | Thème MUI ASPEN avec bleu nuit comme couleur principale | Must | Pages et composants partagés utilisent les tokens ASPEN | transverses (theme) | 2 | fait (primary = blue[800→950] navy, préfixes css `aspen` ; palette secondaires à valider avec la marque) | BP-49, BP-50 |
| AUR-007 | Thème clair = thème par défaut | Must | Première ouverture en clair sauf préférence existante | transverses (theme), settings | 2 | à faire | BP-51 |
| AUR-008 | Thème sombre complet disponible | Must | Pages, menus, formulaires, tableaux, graphiques lisibles en sombre | transverses (theme), tous écrans | 2 | à faire | BP-44, BP-51 |
| AUR-009 | Bascule clair/sombre par l'utilisateur | Must | Changement sans rechargement, persistance définie | settings, theme | 2 | à faire | SEC-28, BP-21 |
| AUR-010 | Routes publiques et protégées définies centralement | Must | Non connecté → redirection Keycloak sur route protégée | routes, app/core | 2–3 | fait (public : `/login`, `/access-request`, `/auth/callback`, `/404` ; protégé : `/app/*` sous `RequireAuth`) | BP-32 ; SEC-02, SEC-16 |
| AUR-011 | Login = OIDC Authorization Code + PKCE | Must | Aucun mot de passe collecté par le frontend ASPEN | authentication | 3 | fait (`keycloak-js` 26, `pkceMethod: 'S256'`, `onLoad: 'check-sso'`, client public, tokens en mémoire ; à valider contre un realm de test) | SEC-16, SEC-17, SEC-42 |
| AUR-012 | Vérifier l'état du compte ASPEN via IdentityService après login | Must | Compte pending/suspended/disabled bloqué des espaces protégés | authentication, identity/profile | 3 | partiel (`fetchAccountStatus` stub + garde `RequireAuth` ; contrat Identity absent — Q-04) | SEC-02, BP-25 |
| AUR-013 | Google SSO géré via Keycloak (brokerage) | Must | Aucun flux Google direct ni secret Google dans le frontend | authentication | 3 | fait par construction (aucun flux Google côté front ; dépend du realm Keycloak) | SEC-16, SEC-17 |
| AUR-014 | Sign up Aurora remplacé par une demande d'accès contrôlée | Must | Aucune activation automatique de compte ASPEN | authentication, identity/profile | 3 | partiel (page `/access-request` informative ; workflow de soumission à définir avec Identity) | SEC-01, BP-25 |
| AUR-015 | Consommer Identity Service via son API documentée | Must | Profil et infos de compte proviennent du backend | identity/profile (+ client services/identity) | 4–5 | partiel (client `services/identity` + `getAccountStatus` branché ; endpoints = stubs « contrat à confirmer » Q-04) | BP-23, BP-24, BP-29 ; SEC-40 |
| AUR-016 | Consommer Security Service selon le contrat de permissions | Must | Menus et actions affichés selon les droits connus | administration/access (+ client services/security) | 4–5 | partiel (client `services/security` + `getMyPermissions` stub ; branchement UI en phase 5) | BP-23, BP-24 ; SEC-02 |
| AUR-017 | Consommer Project Management Service pour tous les domaines métier projet | Must | Écrans projets sans données de démonstration en production | organizations, projects, planning, resources, finance, execution/reporting | 4–5 | partiel (structure `features/` + routes `/app/*` + écrans `ModulePlaceholder` « contrat à confirmer » ; implémentation réelle en attente des OpenAPI — Q-04) | BP-20, BP-23 à BP-25, BP-29 |
| AUR-018 | Client HTTP commun : config, erreurs, authentification API | Must | Appels conformes aux conventions communes | transverses (http client) | 4 | fait (`services/http` : baseURL/env, Bearer via `getAccessToken`, `X-Correlation-ID`, timeout 30s, `ApiError`/`NetworkError`, 401→re-login, retry GET opt-in uniquement) | BP-23 à BP-26, BP-29 |
| AUR-019 | Données de démonstration Aurora supprimées ou isolées en mode dev | Must | Aucune donnée fictive présentée comme réelle en production | transverses (`src/data/*`, `src/config.ts`) | 1–2 | en cours (credentials, routes/users/starter/signup/account, Analytics et PromoCard/ProPlanCTA isolés derrière `import.meta.env.DEV` ; `src/data/*` reste importé par ces pages — suppression effective en phase 5) | SEC-28 ; flag de développement |
| AUR-020 | Pages/composants inutilisés recensés avant suppression | Should | Aucun retrait ne casse une dépendance ou un composant réutilisé | transverses | 1 | en cours | BP-01 ; `aurora-inventory.md` |
| AUR-021 | Écrans responsive et utilisables au clavier | Must | Parcours essentiels fonctionnent desktop, tablette, mobile | transverses, tous écrans | 2, 6 | à faire | BP-43, BP-47, BP-51 |
| AUR-022 | États loading, empty, error, success, forbidden cohérents | Must | Chaque écran API gère ces états explicitement | transverses (composants communs), tous écrans | 2, 5 | à faire | BP-25, BP-30, BP-32 |
| AUR-023 | Routes et actions UI ne remplacent jamais les contrôles backend | Must | Appel API non autorisé rejeté même si UI manipulée | transverses, tous modules | permanent | à faire | SEC-01, SEC-02 |
| AUR-024 | Appels API et événements d'interface testés | Must | Tests unitaires et intégration couvrent les parcours critiques | transverses (tests) | 6 | partiel (Vitest+RTL : client HTTP ×10 cas, RequireAuth ×4, ModulePlaceholder ; Playwright smoke ×3 ; exécution reportée à la CI — Node 21 local incompatible) | BP-56 à BP-60 |
| AUR-025 | Build frontend reproductible et configurable par environnement | Must | Build production sans secrets ni dépendance aux données locales | app/core, build | 6 | partiel (npm ci + lockfile unique + CI Node 22 ; build non vérifié localement — Node 21 < exigence Vite 7) | BP-64, BP-67 ; SEC-37, SEC-39 |
| AUR-NFR-001 | TypeScript/TSX pour les nouveaux développements | Must | Code nouveau typé ; exceptions documentées | transverses | 1–2 | fait (strict + noUnused* activés, 0 erreur) | BP-06 à BP-09 |
| AUR-NFR-002 | Dépendances maîtrisées et verrouillées | Must | Lockfile versionné ; mises à jour contrôlées | app/core | 1 | en cours (npm retenu — Q-11 ; `pnpm-lock.yaml` à supprimer ; 29 vulnérabilités npm audit à traiter) | BP-66 à BP-69 ; SEC-34, SEC-35 |
| AUR-NFR-003 | Aucun secret backend ni client OIDC confidentiel dans le frontend | Must | Inspection config + bundle sans secret | transverses | permanent | à faire | SEC-03, SEC-37, SEC-38 |
| AUR-NFR-004 | Tokens non stockés dans localStorage | Must | Tests/revue confirment la politique de stockage | authentication | 3 | à faire | SEC-18, SEC-28, SEC-29 |
| AUR-NFR-005 | Erreurs sans divulgation d'informations sensibles | Must | Messages utilisateurs distincts des détails techniques | transverses (http, erreurs) | 4–6 | à faire | SEC-40 ; BP-31 |
| AUR-NFR-006 | Performances de navigation et de rendu surveillées | Should | Mesures de build et de performance établies | transverses | 6 | à faire | BP-33 à BP-40, BP-70 |
| AUR-NFR-007 | Composants communs réutilisables et documentés | Must | Domaines utilisent le design system partagé | transverses (components/ui) | 2 | à faire | BP-15, BP-16, BP-61 |
| AUR-NFR-008 | Environnements local, test/staging, production configurables | Must | URLs et paramètres non codés en dur | app/core | 4 | à faire | SEC-37, SEC-39 ; BP-64 |
| AUR-NFR-009 | Compatible avec les navigateurs modernes ciblés | Must | Matrice de navigateurs et tests confirmés | transverses | 6 | à faire | BP-51, BP-32 |
| AUR-NFR-010 | Accessibilité et responsive vérifiés sur parcours essentiels | Must | Checklist de validation documentée | transverses | 2, 6 | à faire | BP-41 à BP-46, BP-47 ; PRD §5.3 |

## Notes de lecture

- Les exigences `AUR-015` à `AUR-017` dépendent des contrats OpenAPI (PRD §16) : tant que le contrat manque, le client est un stub marqué « contrat à confirmer » (protocole §8).
- `AUR-023` est transverse et permanente : aucun module ne peut la clôturer seul ; le backend reste l'autorité.
- Priorités issues du PRD §10/§11 ; « Should » = AUR-020, AUR-NFR-006.
