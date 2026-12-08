# Règles de développement (guide BP)

Source : `docs/Bonnes pratiques de développement frontend.md`. Une règle par ligne, ID stable BP-xx. Indicateurs : **[AUTO]** = automatisable (lint, test, CI), **[REVUE]** = contrôle manuel. Les règles non applicables à une SPA React (SSR, Angular, Vue…) sont listées en fin de fichier.

## Structure (§2)

- BP-01 Organiser le code par feature/fonctionnalité, pas par type technique. [REVUE]
- BP-02 Une feature n'importe d'une autre feature que son `index.ts` public ; `shared/` ne dépend jamais de `features/`. [AUTO] → ESLint `import/no-restricted-paths` ou `eslint-plugin-boundaries`
- BP-03 Éviter les dossiers fourre-tout (`utils/`, `helpers/`, `misc/` non catégorisés). [REVUE]
- BP-04 Utiliser des alias d'import (`@/features/...`) plutôt que des chemins relatifs profonds (`../../../`). [AUTO] → ESLint `no-restricted-imports` sur les patterns `../..`

## Conventions de code (§3)

- BP-05 Respecter le nommage : PascalCase composants/types, camelCase fonctions/variables, UPPER_SNAKE_CASE constantes, kebab-case fichiers non-composants, préfixes `use`/`is`/`has`/`can`, handlers `handleX`/`onX`. [REVUE]
- BP-06 Activer TypeScript `strict: true`. [AUTO] → `tsc --noEmit` + vérification `tsconfig.json` en CI
- BP-07 Interdire `any` (`@typescript-eslint/no-explicit-any`) ; utiliser `unknown` puis narrowing. [AUTO] → ESLint
- BP-08 Typer les frontières (réponses API, props, stockage local) ; valider les données externes à l'exécution (Zod, Valibot). [AUTO] → tests de contrat + revue ; choix de lib à arbitrer (PRD §18.2)
- BP-09 Préférer les unions discriminées aux booléens multiples pour les états (`RequestState<T>`). [REVUE]
- BP-10 Maintenir ESLint avec règles du framework, accessibilité `jsx-a11y` et imports triés. [AUTO] → ESLint + eslint-plugin-import
- BP-11 Formater avec Prettier ; le formatage n'est jamais discuté en revue. [AUTO] → eslint-plugin-prettier + lint-staged
- BP-12 Maintenir un `.editorconfig` pour la cohérence entre éditeurs. [AUTO] → `editorconfig-checker` en CI
- BP-13 Hooks Git (Husky + lint-staged) : lint et formatage des fichiers modifiés avant commit. [AUTO] → hook pre-commit
- BP-14 Commits conventionnels (`feat:`, `fix:`, `refactor:`, `docs:`). [AUTO] → commitlint + commit-msg hook

## Architecture des composants (§4)

- BP-15 Un composant reste sous ~150–200 lignes ; au-delà, le découper. [REVUE]
- BP-16 Limiter les props (< 7 idéalement) ; sinon composition (`children`, slots). [REVUE]
- BP-17 Éviter le prop drilling sur plus de 2 niveaux : composition, contexte ou store. [REVUE]
- BP-18 Composants purs par défaut ; effets avec fonction de nettoyage ; pas d'état dérivé dupliqué (calculer/mémoïser au rendu) ; `key` stable et unique dans les listes, jamais l'index si la liste change. [AUTO partiel] → `react-hooks` ESLint (cleanup, deps) + revue

## Gestion d'état (§5)

- BP-19 Choisir le niveau d'état le plus bas possible selon le tableau §5 (local → remontée → URL → store → cache serveur). [REVUE]
- BP-20 Ne pas copier l'état serveur dans un store global : utiliser un outil de cache dédié (invalidation, revalidation, dédoublonnage). [REVUE] — choix d'outil à arbitrer (PRD §18.2)
- BP-21 Mettre dans l'URL tout état partageable ou devant survivre au rechargement ; état minimal et normalisé. [REVUE]
- BP-22 Les mises à jour d'état sont immuables. [AUTO partiel] → revue + tests

## Communication avec l'API (§6)

- BP-23 Client HTTP centralisé unique dans `shared/api` (base URL, en-têtes, intercepteurs). [REVUE] — cf. PRD §9.1, un client par service backend
- BP-24 Exposer des fonctions typées par ressource ; jamais de `fetch` dispersés dans les composants. [AUTO] → ESLint `no-restricted-globals: fetch` + revue
- BP-25 Gérer systématiquement chargement, erreur, succès et état vide ; timeouts et annulation des requêtes obsolètes (`AbortController`). [AUTO] → tests par écran (AUR-022)
- BP-26 Retry avec backoff uniquement pour les requêtes idempotentes ; aucune mutation ne retry automatiquement (PRD §9.1). [AUTO] → tests du client HTTP
- BP-27 Optimistic UI avec retour arrière pour les actions fréquentes. [REVUE]
- BP-28 Paginer, filtrer et trier côté serveur pour les gros volumes. [REVUE]
- BP-29 Ne jamais faire confiance à la forme d'une réponse API : typer/valider à la frontière. [AUTO] → tests de contrat (MSW + schéma)

## Gestion des erreurs (§7)

- BP-30 Poser des Error Boundaries par zone fonctionnelle. [REVUE]
- BP-31 Distinguer erreurs attendues (validation, 404, 401) et inattendues ; messages compréhensibles sans détail technique ; logger les inattendues vers l'observabilité avec contexte anonymisé. [REVUE]
- BP-32 Prévoir des pages dédiées : 404, 403, erreur serveur, hors-ligne. [REVUE]

## Performance (§8)

- BP-33 Cibles Core Web Vitals : LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1. [AUTO] → Lighthouse CI
- BP-34 Chargement différé des routes et composants lourds (`React.lazy`, `import()`). [REVUE] — déjà partiellement en place (`routes/router.tsx`)
- BP-35 Analyser le bundle (`source-map-explorer` ou équivalent), supprimer les dépendances inutiles, privilégier le treeshaking. [AUTO] → analyse en CI
- BP-36 Images : formats modernes (WebP/AVIF), `srcset`/`sizes`, `loading="lazy"`, dimensions explicites. [AUTO partiel] → revue + Lighthouse
- BP-37 Polices : `font-display: swap`, sous-ensembles, préchargement de la police critique. [REVUE]
- BP-38 Mémoïsation ciblée (`memo`, `useMemo`, `useCallback`) uniquement après mesure ; virtualisation des longues listes ; debounce/throttle des événements fréquents. [REVUE]
- BP-39 Réseau : cache HTTP, compression, `preconnect` vers les origines critiques. [REVUE]
- BP-40 Définir et vérifier en CI un budget de performance (taille bundle, LCP). [AUTO] → script CI

## Accessibilité (§9)

- BP-41 Objectif minimal : WCAG 2.2 niveau AA. [AUTO partiel] → axe en CI + revue
- BP-42 HTML sémantique avant `div`+`role` ; élément cliquable = `button` (action) ou `a` (navigation) ; `alt` pertinent ou `alt=""` ; `label` associé ; erreurs liées par `aria-describedby` et annoncées (`aria-live`). [AUTO] → `eslint-plugin-jsx-a11y` + jest-axe
- BP-43 Navigation clavier complète : ordre de tabulation logique, focus visible, aucun piège de focus, gestion du focus dans les modales et au changement de route. [AUTO partiel] → tests E2E clavier + revue
- BP-44 Contrastes 4,5:1 (texte normal) et 3:1 (grand texte/composants) ; jamais d'information par la seule couleur. [AUTO partiel] → axe + revue
- BP-45 Respecter `prefers-reduced-motion` et `prefers-color-scheme`. [REVUE]
- BP-46 Tester avec lecteur d'écran (NVDA, VoiceOver), axe DevTools et Lighthouse. [AUTO partiel] → axe/jest-axe en CI ; lecture d'écran = revue

## HTML et CSS (§10)

- BP-47 Approche mobile-first, points de rupture basés sur le contenu. [REVUE]
- BP-48 Unités relatives (`rem`, `%`, `clamp()`) ; `px` pour les bordures fines ; Flexbox/Grid ; `container queries` pour composants autonomes. [REVUE]
- BP-49 Définir des design tokens (couleurs, espacements, typographie, rayons, ombres) en variables CSS. [REVUE] — PRD §5 impose tokens ASPEN
- BP-50 Une seule stratégie de style (ici : MUI/Emotion + Sass existant, pas de Tailwind — PRD §4.1) ; éviter `!important`, sélecteurs trop profonds, dépendance à l'ordre d'import. [AUTO partiel] → stylelint
- BP-51 Prévoir mode sombre, impression et RTL si nécessaire ; tester sur les navigateurs réellement ciblés (Browserslist + Can I Use). [REVUE]

## Formulaires (§11)

- BP-52 Validation côté client pour l'ergonomie, toujours redoublée côté serveur ; valider à la perte de focus ou à la soumission, pas à chaque frappe. [REVUE] — convention de lib à arbitrer (PRD §18.2)
- BP-53 Messages d'erreur précis près du champ avec le moyen de corriger ; attributs natifs `type`, `autocomplete`, `inputmode`, `required`, `pattern`. [AUTO partiel] → jsx-a11y + revue
- BP-54 Désactiver le bouton de soumission pendant l'envoi (anti double soumission) et afficher l'état ; conserver les saisies en cas d'erreur. [REVUE]

## Internationalisation (§12)

- BP-55 Aucune chaîne en dur dans les composants : fichiers de traduction ; `Intl` (`DateTimeFormat`, `NumberFormat`, `PluralRules`) pour dates/nombres/devises/pluriels ; prévoir +30 % d'expansion ; attribut `lang` sur `<html>` et passages dans une autre langue. [AUTO partiel] → lint i18n / revue ; décision i18n à consigner (`decisions-and-conflicts.md`)

## Tests (§13)

- BP-56 Appliquer la pyramide : unitaires (Vitest/Jest), composants (Testing Library), intégration (MSW), E2E (Playwright), visuels, accessibilité (axe). [AUTO] → CI ; aucun framework de test installé à ce jour
- BP-57 Tester le comportement visible, pas l'implémentation : requêtes par rôle/texte (`getByRole`). [REVUE]
- BP-58 Tests indépendants, déterministes, lisibles (Arrange/Act/Assert) ; réseau simulé avec MSW plutôt que mocks internes. [AUTO] → CI + revue
- BP-59 Couvrir en priorité les parcours critiques et cas limites ; la couverture est un indicateur, pas un objectif. [AUTO] → rapport de couverture en CI
- BP-60 Corriger un bug commence par écrire le test qui le reproduit. [REVUE]

## Documentation (§14)

- BP-61 Documenter chaque composant partagé dans Storybook (états, variantes, accessibilité). [REVUE] — absent du PRD, décision à consigner
- BP-62 `README` par projet (prérequis, installation, scripts, architecture, conventions, déploiement) ; ADR pour les décisions structurantes ; TSDoc pour les API publiques ; commenter le *pourquoi*, jamais le *quoi*. [REVUE]

## Git, revues et livraison (§15)

- BP-63 Branches courtes (`feature/...`, `fix/...`) ; commits atomiques conventionnels ; PR petites (< 400 lignes si possible) avec description, captures et plan de test. [REVUE]
- BP-64 Pipeline CI par PR : installation reproductible (`npm ci`/`pnpm i`, lockfile), lint + `tsc --noEmit`, tests unitaires/intégration, build production + budget de taille, audit dépendances (`npm audit`), E2E + accessibilité sur preview. [AUTO]
- BP-65 Déploiements progressifs (feature flags, canary) et retour arrière rapide. [REVUE]

## Dépendances (§16)

- BP-66 Évaluer chaque nouvelle dépendance : taille, maintenance, licence, alternatives natives ; justification écrite (PRD §4.1). [REVUE]
- BP-67 Versionner le lockfile et mettre à jour régulièrement (Renovate, Dependabot). [AUTO]
- BP-68 Éviter les bibliothèques massives pour un besoin simple ; préférer les imports modulaires (treeshaking). [REVUE]
- BP-69 Épingler les versions critiques ; lire les notes de version avant une mise à jour majeure. [REVUE]

## Observabilité (§17)

- BP-70 Suivi des erreurs JS (Sentry) avec source maps privées ; mesure RUM des Web Vitals ; analytique respectueuse du RGPD (consentement, minimisation) ; journalisation client limitée et sans données personnelles. [AUTO partiel] → config CI + revue

## Non applicable à une SPA React (exemples du guide non retenus)

- SSR, SSG, ISR, rendu serveur (§8.2) — hors périmètre : artefact statique Vite (PRD §14).
- Exemples de code Vue/Angular/Svelte et `v-html`, `[innerHTML]`, `bypassSecurityTrust*` (§17 guide SEC, §3.2) — le projet est React ; équivalents : `dangerouslySetInnerHTML` (cf. SEC).
- Choix de bibliothèques citées comme exemples (TanStack Query, Zustand, i18next, Yup…) — le PRD §4.1 impose d'auditer Aurora avant d'imposer quoi que ce soit ; voir `decisions-and-conflicts.md`.
- Tailwind CSS comme « une stratégie de style » — explicitement exclu par le PRD §4.1/§18.1.
- Next.js/Nuxt `_server actions_`, routes API serveur — pas de serveur frontend.
