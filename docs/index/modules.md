# Cartographie des modules frontend ASPEN

Sources : PRD §6 (domaines), §7 (routes), §9 (backend), §15 (phases). Les routes sont indicatives (PRD §7) ; la structure actuelle d'Aurora (`src/pages`, `src/layouts`, `src/routes`) fait foi pour l'existant — voir `aurora-inventory.md`.

Légende backend : **KC** = Keycloak · **ID** = Identity Service · **SEC** = Security Service · **PM** = Project Management Service.

## Modules métier

### authentication
- **Objectif** : démarrage OIDC, callback, état de connexion, logout, guards UX, demande d'accès.
- **Routes** : `/login` (→ redirection KC), `/auth/callback`, `/access-request`, `/` (aiguillage public/protégé).
- **Backend** : KC (flux OIDC AuthCode+PKCE) ; ID pour l'état du compte après login (AUR-012).
- **Exigences** : AUR-010 à AUR-014, AUR-023, AUR-NFR-004.
- **Règles critiques** : SEC-16 à SEC-21 (OIDC, stockage, JWT, logout) ; BP-52/54 (formulaires) ; aucun mot de passe collecté (AUR-011).
- **Dépendances** : app/core (providers, http), identity/profile (statut compte), transverses routes.
- **Phase** : 3.
- **Critères de sortie** : connexion/déconnexion OIDC fonctionnelles ; compte non actif bloqué ; aucun token en localStorage ; parcours demande d'accès sans activation auto.

### dashboard
- **Objectif** : accueil connecté, indicateurs, raccourcis, synthèses.
- **Routes** : `/app/dashboard` (remplace `/` actuel d'Aurora, qui pointe sur Analytics).
- **Backend** : PM + ID + SEC selon les données affichées (PRD §6).
- **Exigences** : AUR-003, AUR-017, AUR-019, AUR-022, AUR-021.
- **Règles critiques** : BP-33 à BP-40 (perf, ECharts) ; BP-25/29 (états, validation réponses) ; données réelles uniquement en prod.
- **Dépendances** : transverses (http, theme, composants communs) ; clients services/*.
- **Phase** : 5 (maquette adaptable dès phase 2).
- **Critères de sortie** : indicateurs alimentés par API réelles ou états vides explicites ; aucune donnée `src/data/*` en prod ; thèmes clair/sombre OK.

### identity / profile
- **Objectif** : profil, coordonnées, préférences de compte, demande d'accès.
- **Routes** : `/app/profile`, `/app/preferences`.
- **Backend** : ID (profil, état compte, préférences si exposées).
- **Exigences** : AUR-012, AUR-014, AUR-015.
- **Règles critiques** : BP-52 à BP-54 (formulaires) ; SEC-30/31 (validation entrées) ; SEC-28/29 (pas de données perso en stockage).
- **Dépendances** : http client, authentication (session), theme (préférences d'affichage → settings).
- **Phase** : 5 (écrans) / 4 (client API).
- **Critères de sortie** : profil lu/maj via API ID ; erreur 403/404/422 gérée ; aucune donnée démo.

### organizations
- **Objectif** : liste, création, gestion des organisations, membres et invitations.
- **Routes** : `/app/organizations`, `/app/organizations/:id`.
- **Backend** : PM.
- **Exigences** : AUR-017, AUR-022, AUR-023.
- **Règles critiques** : BP-23 à BP-29 ; SEC-02 (permissions indicatives seulement).
- **Dépendances** : http client, components communs (tableaux, formulaires), permissions (administration/access pour affichage).
- **Phase** : 5.
- **Critères de sortie** : CRUD + invitations raccordés à l'API PM ; états loading/empty/error/forbidden ; tests des mutations (pas de retry auto, BP-26).

### projects
- **Objectif** : liste, création, détail et cycle de vie des projets.
- **Routes** : `/app/projects`, `/app/projects/:projectId`.
- **Backend** : PM.
- **Exigences** : AUR-017, AUR-022.
- **Règles critiques** : BP-23 à BP-29 ; pagination/filtrage côté serveur (BP-28).
- **Dépendances** : http client, components communs ; navigation vers sous-domaines (planning, resources, finance, execution).
- **Phase** : 5.
- **Critères de sortie** : liste/détail/création via API PM ; accès conditionné par permissions projet (affichage) avec refus backend effectif.

### planning
- **Objectif** : WBS, activités, jalons, dépendances, calendriers, baselines, vues de planification.
- **Routes** : `/app/projects/:projectId/planning` (+ sous-vues à définir selon contrat PM).
- **Backend** : PM.
- **Exigences** : AUR-017, AUR-021, AUR-022.
- **Règles critiques** : BP-38 (virtualisation longues listes, perf) ; BP-29 (validation réponses) ; ECharts pour vues (BP-36).
- **Dépendances** : projects (contexte `:projectId`), http client, components communs (DataGrid, graphiques).
- **Phase** : 5.
- **Critères de sortie** : écrans de planification raccordés au contrat PM ; gestion des conflits 409 ; responsive sur les vues denses.

### resources
- **Objectif** : ressources, affectations, disponibilité, charge et conflits.
- **Routes** : `/app/projects/:projectId/resources`.
- **Backend** : PM.
- **Exigences** : AUR-017, AUR-022.
- **Règles critiques** : BP-23 à BP-29 ; BP-38 (listes longues) ; 409 conflits métier explicite.
- **Dépendances** : projects, planning (données partagées), http client.
- **Phase** : 5.
- **Critères de sortie** : consultation/affectation via API PM ; conflits affichés proprement ; aucune donnée fictive en prod.

### finance
- **Objectif** : budgets, coûts et indicateurs financiers.
- **Routes** : `/app/projects/:projectId/finance`.
- **Backend** : PM.
- **Exigences** : AUR-017, AUR-022.
- **Règles critiques** : BP-29 (montants = données sensibles à la forme) ; BP-42/44 (a11y tableaux) ; `Intl.NumberFormat` pour devises (BP-55).
- **Dépendances** : projects, http client, components communs.
- **Phase** : 5.
- **Critères de sortie** : indicateurs financiers via API PM ; montants formatés via `Intl` ; états d'erreur explicites.

### execution / reporting
- **Objectif** : avancement, suivi, tableaux de bord et rapports.
- **Routes** : `/app/projects/:projectId/execution`, `/app/reports` (ou `/reports` selon arbitrage — PRD §7 ambigu).
- **Backend** : PM.
- **Exigences** : AUR-017, AUR-021, AUR-022.
- **Règles critiques** : BP-33 à BP-40 (graphiques, perf) ; BP-55 (i18n formats) ; états forbidden 403.
- **Dépendances** : projects, dashboard (composants KPI/graphiques partagés), http client.
- **Phase** : 5.
- **Critères de sortie** : rapports/avancement via API PM ; graphiques lisibles en thème sombre ; export/partage selon contrat.

### administration / access
- **Objectif** : administration des rôles et permissions exposés aux utilisateurs habilités.
- **Routes** : `/app/admin/*`.
- **Backend** : SEC (permissions) + API métiers selon propriété des ressources.
- **Exigences** : AUR-016, AUR-023.
- **Règles critiques** : SEC-02 (affichage ≠ autorisation) ; SEC-30 (validation entrées admin) ; BP-52/54.
- **Dépendances** : http client, permissions (module permissions transversal), components communs.
- **Phase** : 5 (après contrat SEC, phase 4).
- **Critères de sortie** : écrans admin selon permissions connues ; chaque action doublée par contrôle backend ; audit des actions sensibles.

### settings
- **Objectif** : préférences d'affichage, thème, paramètres utilisateur.
- **Routes** : `/app/preferences` (partagé avec identity/profile selon nature — PRD §6).
- **Backend** : frontend (local) + ID si la préférence est exposée par contrat.
- **Exigences** : AUR-007 à AUR-009.
- **Règles critiques** : SEC-28/29 (stockage : préférences non sensibles OK en localStorage, purge logout) ; BP-21 (état URL si partageable) ; BP-52.
- **Dépendances** : theme (provider), identity/profile (si persistance serveur), SettingsPanel Aurora existant.
- **Phase** : 2 (thème) / 5 (reste).
- **Critères de sortie** : bascule de thème sans rechargement, persistance définie (arbitrage PRD §18.2), clair par défaut.

## Modules transverses

### app / core
- **Objectif** : bootstrap, providers globaux, configuration, gestion des erreurs, contexte global.
- **Backend** : aucun direct.
- **Exigences** : AUR-001, AUR-002, AUR-003, AUR-025, AUR-NFR-008.
- **Règles critiques** : BP-01 à BP-04 ; BP-30/32 (Error Boundaries, pages d'erreur) ; SEC-37/39 (config/build).
- **Dépendances** : tout (point d'entrée `main.tsx`, `App.tsx`).
- **Phase** : 1–2, puis continu.
- **Critères de sortie** : app démarre/build indépendant ; providers session+thème+http en place ; erreurs globales gérées.

### theme
- **Objectif** : thème MUI ASPEN clair/sombre, tokens (bleu nuit), design tokens CSS.
- **Backend** : aucun.
- **Exigences** : AUR-005 à AUR-009, AUR-NFR-010.
- **Règles critiques** : BP-49, BP-51 ; BP-44 (contrastes) ; `colorSchemes.dark` actuellement `false` dans `src/theme/theme.ts` → à compléter.
- **Dépendances** : app/core (SettingsProvider pour la persistance).
- **Phase** : 2.
- **Critères de sortie** : tokens ASPEN en place ; sombre complet sur pages/composants/graphiques ; bascule persistée.

### http client (`services/http`)
- **Objectif** : client HTTP commun par service backend : base URL par env, intercepteurs (Bearer token, correlation ID, timeouts), gestion 401/403/404/409/422/5xx/réseau, pas de retry auto sur mutations.
- **Backend** : ID, SEC, PM via variables `VITE_*_API_BASE_URL`.
- **Exigences** : AUR-018, AUR-NFR-005, AUR-NFR-008.
- **Règles critiques** : BP-23 à BP-26, BP-29 ; SEC-24/25 (réseau) ; token jamais loggé (SEC-40).
- **Dépendances** : authentication (source du token), app/core (config env).
- **Phase** : 4.
- **Critères de sortie** : un client par service ou factory commune ; mapping erreurs → messages utilisateur ; tests MSW des codes d'erreur ; AbortController.

### services (clients API)
- **Objectif** : clients typés par backend : `identity/`, `security/`, `project-management/`.
- **Backend** : ID, SEC, PM.
- **Exigences** : AUR-015 à AUR-017.
- **Règles critiques** : BP-24, BP-29 (fonctions typées, validation frontière) ; « contrat à confirmer » tant que l'OpenAPI manque (PRD §16).
- **Dépendances** : http client.
- **Phase** : 4 (structure + stubs), 5 (consommation réelle).
- **Critères de sortie** : fonctions par ressource typées ; stubs marqués ; génération de types depuis OpenAPI si outillage retenu.

### layouts
- **Objectif** : layouts authentifié (MainLayout : sidenav, appbar, footer) et public (AuthLayout).
- **Backend** : aucun.
- **Exigences** : AUR-003, AUR-010, AUR-021.
- **Règles critiques** : BP-15/16 (taille, props) ; BP-43 (focus/clavier) ; navigation filtrée par permissions (affichage seulement).
- **Dépendances** : theme, routes, authentication (guards UX), sitemap (à reconstruire par domaines).
- **Phase** : 2.
- **Critères de sortie** : shell ASPEN responsive ; menus conditionnés par droits connus ; `sitemap.ts` remplacé par la navigation ASPEN.

### routes
- **Objectif** : routes publiques/protégées centralisées, guards, lazy loading.
- **Backend** : aucun.
- **Exigences** : AUR-010, AUR-021, AUR-025.
- **Règles critiques** : BP-32 ; lazy déjà en place (`router.tsx`) ; guard = UX seulement (SEC-02).
- **Dépendances** : app/core, layouts, tous les modules (imports lazy).
- **Phase** : 2 (structure), 3 (guards auth).
- **Critères de sortie** : table de routes unique ; non connecté → KC sur route protégée ; 404/403 dédiées.

### components communs (`shared/ui` cible)
- **Objectif** : design system partagé : boutons, champs, tableaux, états (loading/empty/error/forbidden), DataGrid, graphiques, notifications.
- **Backend** : aucun.
- **Exigences** : AUR-022, AUR-NFR-007, AUR-021.
- **Règles critiques** : BP-15/16/18 ; BP-41 à BP-46 (a11y) ; composants documentés (BP-61 si Storybook retenu).
- **Dépendances** : theme, Iconify, MUI X.
- **Phase** : 2.
- **Critères de sortie** : états AUR-022 disponibles comme composants réutilisables ; tous les domaines les utilisent.

## Graphe de dépendances (simplifié)

```
app/core ──┬──> theme ──────────────> components communs ──> layouts ──> routes
           ├──> http client ──> services/* ──> modules métier (identity, orgs, projects…)
           └──> authentication ──> guards routes + source du token pour http client
settings ──> theme (+ identity si persistance serveur)
dashboard / execution ──> services project-management + components KPI partagés
administration/access ──> services security + permissions affichage (consommé par layouts/routes)
```

Règle : aucun module métier n'importe un autre module métier directement ; passage par `services/*` et `components communs` (BP-02).

## Ordre d'implémentation recommandé (PRD §15)

1. **Phase 1 — Audit/bootstrap** : `aurora-inventory.md` validé ; deps/licences vérifiées ; `tsconfig` strict + ESLint renforcé ; isolation données démo (AUR-019) ; inventaire avant tout retrait (AUR-020).
2. **Phase 2 — Socle ASPEN** : branding (AUR-005), tokens bleu nuit (AUR-006), thème clair/sombre (AUR-007/008/009), layouts + routes + sitemap ASPEN, composants communs + états AUR-022.
3. **Phase 3 — Authentification** : keycloak-js PKCE, callback, logout, garde compte actif via ID, demande d'accès (AUR-010 à AUR-014).
4. **Phase 4 — Couche API** : clients ID/SEC/PM, gestion des erreurs, types depuis OpenAPI (AUR-015 à AUR-018, NFR-005/008).
5. **Phase 5 — Domaines métier** : profile → organizations → projects → planning/resources/finance → execution/reporting → administration, selon disponibilité des contrats.
6. **Phase 6 — Qualité/livraison** : tests E2E, a11y, perf, sécurité, build, déploiement (AUR-024/025, NFR-006/009/010).
