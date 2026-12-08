# Inventaire du code Aurora (état réel au 2026-12-08)

Classification : **RÉUTILISER** (tel quel) / **ADAPTER** (modifier) / **REMPLACER** (substituer par équivalent ASPEN) / **RETIRER** (supprimer après vérification d'usage — AUR-020). Aucune suppression à ce stade.

Légende modules : voir `modules.md`. Exigences : voir `requirements.md`.

## 1. Projet, outillage, licence

| Élément | Constat | Décision | Justification |
|---|---|---|---|
| Licence | MIT, ThemeWagon (`LICENSE.md`, README badge) | RÉUTILISER | Compatible usage commercial ; conserver le copyright |
| `package.json` name/version | `aurora-free` v1.0.0 | ADAPTER | Renommer (ex. `aspen-frontend`) lors du branding (AUR-005) |
| Scripts npm | `dev`, `build`, `lint`, `preview`, `pretty`, `predeploy`, `deploy` (gh-pages) | ADAPTER | Ajouter `typecheck` (`tsc --noEmit`), `test`, `test:e2e` ; `deploy`/`gh-pages` à retirer ou remplacer par la CI réelle (AUR-025) |
| `vite.config.ts` | Vite 7 + plugin-react + `vite-plugin-checker` (tsc+eslint overlay) + tsconfigPaths ; port 5005 ; `base` via `VITE_BASENAME` | RÉUTILISER + ADAPTER | Bon socle ; ajouter config CSP/build selon `decisions-and-conflicts.md` C-04 |
| `tsconfig.json` | `strict` commenté ; `noUnusedLocals`/`noUnusedParameters`/`noFallthroughCasesInSwitch` désactivés ; alias `*` → `src/*` | ADAPTER | Réactiver strict progressivement (AUR-NFR-001, BP-06) — phase 1 |
| `eslint.config.mjs` | Flat config TS ; mais `react-hooks/*` (rules-of-hooks, exhaustive-deps, purity…) et `no-explicit-any` désactivés ; `react/no-unescaped-entities` off | ADAPTER | Réactiver progressivement (BP-07, BP-10) ; ajouter `jsx-a11y`, `eslint-plugin-security`, `no-unsanitized` (SEC-06, SEC-43) |
| `.prettierrc.cjs` | Prettier + `@trivago/prettier-plugin-sort-imports` avec ordre d'imports custom | RÉUTILISER | Cohérent BP-11 ; adapter les patterns si structure `features/` |
| `.npmrc` | `save-exact=true`, `loglevel=error` | RÉUTILISER | Épinglage strict (BP-69, SEC-34) |
| `.env` | `VITE_APP_VERSION`, `VITE_APP_PORT=5005`, `VITE_BASENAME=/aurora-free`, `VITE_ASSET_BASE_URL=https://prium.github.io/aurora` | ADAPTER | Créer `.env.example` ; retirer `VITE_ASSET_BASE_URL` externe (assets démo distants) ; ajouter variables PRD §9.2 |
| `index.html` | title "Aurora", favicon `/aurora.svg`, meta description Aurora, polices Google externes | ADAPTER | Branding ASPEN (AUR-005) ; auto-héberger les polices (SEC-41, BP-37) ; `lang="en"` → `fr` si locale unique |
| Lockfiles | `package-lock.json` **et** `pnpm-lock.yaml` présents | ADAPTER | Un seul gestionnaire (Q-11, défaut pnpm) |

## 2. Bootstrap et routes

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `main.tsx` | `src/main.tsx` | ADAPTER | Providers à étendre : OIDC (authentication), http client, QueryClient si retenu ; conserver StrictMode |
| `App.tsx` | `src/App.tsx` | RÉUTILISER | Outlet + SettingsPanel ; léger |
| `config.ts` | `src/config.ts` | ADAPTER | `defaultAuthCredentials` (identifiants démo) → RETIRER (AUR-019) ; `assetsDir` → local `public/assets` ; `fontFamily` liste à réduire aux polices ASPEN |
| `routes/router.tsx` | `src/routes/router.tsx` | ADAPTER | Lazy loading déjà en place (BP-34) ; restructure par domaines PRD §7 ; ajouter guards auth (AUR-010) ; `basename` OK |
| `routes/paths.ts` | `src/routes/paths.ts` | REMPLACER | Routes démo (`/users`, `/starter`, `/account`) → routes ASPEN §7 |
| `routes/sitemap.ts` | `src/routes/sitemap.ts` | REMPLACER | Menu démo (multi-level factice, liens `#!`) → navigation par domaines + filtrage permissions |

## 3. Pages

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `Login` | `src/pages/authentication/Login.tsx` | REMPLACER | Formulaire login → déclencheur de redirection OIDC (AUR-011) ; supprimer pré-remplissage credentials démo |
| `Signup` | `src/pages/authentication/Signup.tsx` | REMPLACER | → page `/access-request` (demande d'accès, AUR-014) |
| `Analytics` (dashboard) | `src/pages/dashboard/Analytics.tsx` | ADAPTER | Base du futur `/app/dashboard` ; données `src/data/dashboard.tsx` → API PM (AUR-017, AUR-019) |
| `UserList` | `src/pages/users/UserList.tsx` | RETIRER (à confirmer) | Page démo utilisateurs ; fonction proche d'`administration/access` mais données fictives — ne pas réutiliser les données, évaluer la mise en page |
| `Account` | `src/pages/others/Account.tsx` | ADAPTER | Base de `identity/profile` ; `AccountsProvider` + données `src/data/account/*` → API Identity (AUR-015) ; onglets à adapter au contrat |
| `Starter` | `src/pages/others/Starter.tsx` | RETIRER (à confirmer) | Page de documentation template sans équivalent ASPEN identifié |
| `Page404` | `src/pages/errors/Page404.tsx` | ADAPTER | Base des pages d'erreur ; ajouter 403 + erreur serveur + hors-ligne (BP-32, AUR-022) |

## 4. Layouts

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `main-layout` (index, app-bar, sidenav, footer) | `src/layouts/main-layout/**` | ADAPTER | Socle du layout authentifié ASPEN ; sidenav multi-niveaux réutilisable ; items à remplacer par sitemap ASPEN ; responsive déjà géré (BP-47) |
| `auth-layout` | `src/layouts/auth-layout/index.tsx` | RÉUTILISER | Layout public simple pour login/callback/access-request |
| `NavProvider`, `NavItem(Popper)`, `Sidenav*` | `src/layouts/main-layout/**` | RÉUTILISER | Mécanique de navigation multi-niveaux, collapse, drawer mobile |
| `ThemeToggler`, `LanguageMenu`, `NotificationMenu`, `ProfileMenu`, `SearchBox`, `ProSnackbar`, `AppbarActionItems` | `src/layouts/main-layout/common/**` | ADAPTER/RETIRER | `ThemeToggler` → AUR-009 (adapter) ; `LanguageMenu` → sans objet si locale unique (Q-07) ; `NotificationMenu`/`SearchBox`/`ProSnackbar` → démo ou non specifiés PRD : évaluer en phase 2 ; `ProfileMenu` → adapter (logout OIDC) |

## 5. Providers et état

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `SettingsProvider` + `SettingsReducer` | `src/providers/`, `src/reducers/` | RÉUTILISER | Config UI (sidenav, font) persistée en localStorage — préférences non sensibles, conforme SEC-28 |
| `ThemeProvider` | `src/providers/ThemeProvider.tsx` | ADAPTER | `modeStorageKey="aurora-mode"` → renommer clé ASPEN ; brancher `colorSchemes.dark` (actuellement `false`) ; persistance thème à arbitrer (Q-06) |
| `BreakpointsProvider` | `src/providers/BreakpointsProvider.tsx` | RÉUTILISER | Utilitaires responsive |
| `SettingsPanelProvider` + `components/settings-panel/*` | `src/providers/`, `src/components/settings-panel/` | ADAPTER | Panneau de personnalisation (font, couleur) → base des `settings` ASPEN ; revue des options exposées |
| `AccountsProvider` | `src/providers/AccountsProvider.tsx` | REMPLACER | État compte local → données Identity Service (AUR-015) |
| *(à créer)* OIDC provider | — | CRÉER | keycloak-js + contexte session (phase 3) ; `react-keycloak-js` possible (Q-02) |
| *(à créer)* HTTP client + providers services | `services/` | CRÉER | Phase 4 (AUR-018) |

## 6. Thème et design system

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `theme/theme.ts` + `palette/` + `shadows.ts` + `typography.ts` | `src/theme/` | ADAPTER | Base MUI 7 `colorSchemes`/`cssVariables` ; `dark: false` → palette sombre complète ; tokens → bleu nuit ASPEN (AUR-006) ; `cssVarPrefix: 'aurora'` → `aspen` |
| `theme/components/*` (30+ overrides MUI) | `src/theme/components/**` | RÉUTILISER | Surcharge de composants MUI (Button, TextField, DataGrid, Paper…) — socle design system ; audit a11y/contrastes en phase 2 (BP-44) |
| `theme/styles/*` (keyFrames, popper, simplebar) | `src/theme/styles/` | RÉUTILISER | Utilitaires de style existants |
| `sxConfig.ts` | `src/theme/sxConfig.ts` | RÉUTILISER | Config `sx` custom (palette colors) |

## 7. Composants

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `base/IconifyIcon`, `base/Image`, `base/NumberTextField`, `base/PhoneTextfield`, `base/ReactEchart`, `base/SimpleBar`, `base/StatusAvatar` | `src/components/base/` | RÉUTILISER | Primitifs UI ; `ReactEchart` → base des graphiques (ECharts) ; `StatusAvatar` → listes utilisateurs |
| `common/*` (Logo, PasswordTextField, SectionHeader, CountrySelect, DashboardMenu/SelectMenu, PromoCard) | `src/components/common/` | ADAPTER | `Logo` → branding ASPEN ; `PasswordTextField` → inutile si pas de mot de passe collecté (AUR-011) → évaluer ; autres → réutilisables |
| `icons/*` | `src/components/icons/` | RÉUTILISER | Icônes checkbox/radio/settings customs |
| `loading/PageLoader` | `src/components/loading/` | RÉUTILISER | Fallback Suspense + état loading |
| `pagination/*` | `src/components/pagination/` | RÉUTILISER | Pagination DataGrid/Table |
| `styled/*` (OutlinedBadge, StyledFormControl, StyledTextField) | `src/components/styled/` | RÉUTILISER | Champs stylés MUI |
| `sections/account/**` | `src/components/sections/account/` | ADAPTER | Base des écrans profil (identity/profile) ; données branchées sur `src/data/account/*` à remplacer par API ID |
| `sections/authentications/*` (LoginForm, SignupForm, SocialAuth) | `src/components/sections/authentications/` | REMPLACER | Formulaires login/signup → OIDC redirect + access-request ; `SocialAuth` = boutons factices → retirer (AUR-013/014) |
| `sections/dashboards/analytics/**` | `src/components/sections/dashboards/` | ADAPTER | KPI, TopCampaigns, UserByCountry, UserEngagement, ProPlanCTA → base du dashboard ASPEN ; données démo → API |
| `sections/notification/*` | `src/components/sections/notification/` | ADAPTER/RETIRER | NotificationList/ActionMenu/MenuItemAvatar → évaluer besoin réel (non spécifié PRD) ; données `src/data/notifications.tsx` démo |
| `sections/user-table/**` | `src/components/sections/user-table/` | RÉUTILISER (structure) | UsersTable + filtres + PageHeader/Breadcrumb = bonne base pour tout tableau de données ASPEN ; données branchées API |
| `settings-panel/*` | `src/components/settings-panel/` | ADAPTER | Voir providers §5 |

## 8. Données de démonstration (AUR-019)

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `data/users.tsx`, `data/notifications.tsx`, `data/dashboard.tsx`, `data/countries.ts`, `data/languages.ts`, `data/color-presets.ts`, `data/account/*` | `src/data/**` | RETIRER en prod / isoler en dev | Données fictives ; conserver derrière flag `import.meta.env.DEV` uniquement si utiles aux maquettes phase 2 |
| `types/{users,dashboard,notification,accounts,countries}.ts` | `src/types/` | ADAPTER | Types démo → remplacés par types générés depuis OpenAPI (PRD §9.1) ; `accounts.ts` base pour le profil |
| Avatars distants | `${VITE_ASSET_BASE_URL}/images/avatar/N.webp` → `prium.github.io` | RETIRER | Assets externes démo ; remplacer par assets locaux ou initiales |

## 9. Helpers, hooks, libs

| Élément | Chemin | Décision | Justification |
|---|---|---|---|
| `lib/utils.ts` (`getItemFromStore`…) | `src/lib/utils.ts` | ADAPTER | Helpers `localStorage` génériques — restreindre aux préférences UI non sensibles (SEC-28) ; `getDates`/`getPastDates` utiles pour planning/finance |
| `lib/constants.ts` | `src/lib/constants.ts` | ADAPTER | `documentationPath`, `mainDrawerWidth` ; documentationPath pointe vers doc template → adapter |
| `lib/iconify/*` | `src/lib/iconify/` | RÉUTILISER | Enregistrement datasets Iconify |
| `helpers/echart-utils.ts` | `src/helpers/echart-utils.ts` | RÉUTILISER | `getColor` (thème→ECharts) ; dossier `helpers/` fourre-tout à résorber (BP-03) |
| `hooks/*` (useNumberFormat, useSettingsPanelMountEffect, useToggleChartLegends) | `src/hooks/` | RÉUTILISER | Hooks UI existants ; `useNumberFormat` → base i18n nombres (BP-55) |

## 10. Dépendances `package.json`

| Dépendance | Usage constaté | Décision | Justification |
|---|---|---|---|
| react 19, react-dom 19 | Socle | RÉUTILISER | PRD §18.1 |
| @mui/material, @mui/system, @mui/utils, @mui/lab, @emotion/* | Design system | RÉUTILISER | PRD §18.1 ; `@mui/lab` à surveiller (beta) |
| @mui/x-data-grid | Tableaux | RÉUTILISER | Vérifier licence MUI X (MIT pour DataGrid community) — confirmer version/édition |
| sass | **Aucun .scss dans src** | ADAPTER | Dépendance installée mais inutilisée ; conserver (baseline PRD) ou retirer — cf. C-02 |
| echarts + echarts-for-react | Graphiques dashboard | RÉUTILISER | Thème clair/sombre à brancher (AUR-008) |
| @iconify/react | Icônes | RÉUTILISER | PRD §4 |
| simplebar-core + simplebar-react | Scrollbars custom | RÉUTILISER | `base/SimpleBar`, sidenav |
| gsap + @gsap/react | Animations | ADAPTER | Vérifier usage réel ; licence GSap standard (no-charge) OK ; à confirmer utile |
| lodash.merge | Merge config/thème | RÉUTILISER | Usage limité, import ciblé OK (BP-68) |
| clsx, dayjs, react-device-detect, react-router-hash-link | Utilitaires | RÉUTILISER | dayjs → `Intl` à privilégier pour formats (BP-55) ; `reactjs-social-login` **absent des deps** (déclaration `.d.ts` morte → RETIRER) |
| react-router 7 | Routage | RÉUTILISER | PRD §18.1 |
| **À ajouter (phase 3-4)** | keycloak-js ; client HTTP (axios ou fetch — PRD §4.1 « axios possible ») ; validateur runtime (Zod ?) ; framework de test (Vitest + Testing Library + MSW + Playwright) | CRÉER | Chaque ajout = justification écrite (BP-66) + vérif licence |

## 11. Synthèse des écarts Aurora → ASPEN (reportés dans `decisions-and-conflicts.md` C-07)

1. `strict` TS et règles ESLint affaiblies → durcissement phase 1.
2. `colorSchemes.dark: false` → thème sombre à implémenter (AUR-008).
3. Credentials démo + `src/data/*` + assets distants → isolation dev / suppression prod (AUR-019).
4. `reactjs-social-login.d.ts` mort + `SocialAuth` factice → flux Keycloak (AUR-013/014).
5. Double lockfile → un seul package manager (Q-11).
6. Pas de client HTTP, pas d'OIDC, pas de tests, pas de CI → phases 3, 4, 6.
7. Routes/sitemap/branding 100 % démo → remplacement progressif (AUR-005, AUR-010).
