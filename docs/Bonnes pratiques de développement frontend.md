# Bonnes pratiques de développement frontend 

Guide de référence pour concevoir, écrire, tester et livrer des applications web frontend maintenables, performantes et accessibles. Il est agnostique du framework (React, Vue, Angular, Svelte) ; les exemples utilisent TypeScript et React lorsque c'est utile. 

## 1. Principes directeurs 

- **Lisibilité avant astuce** : le code est lu bien plus souvent qu'il n'est écrit. 

- **Composition plutôt qu'héritage** : construire l'interface à partir de petits composants réutilisables. 

- **Une responsabilité par module** : un composant, un hook ou une fonction fait une seule chose. 

- **Le navigateur est un environnement hostile et hétérogène** : réseaux lents, appareils modestes, extensions, utilisateurs avec handicap. 

- **Automatiser ce qui peut l'être** : formatage, lint, tests et contrôles dans la CI plutôt que dans les revues. 

- **Mesurer avant d'optimiser** : toute optimisation s'appuie sur une mesure (Lighthouse, Web Vitals, profiler). 

## 2. Structure du projet 

Organiser par **fonctionnalité (feature)** plutôt que par type technique : le code qui change ensemble reste ensemble. 

1 / 10 

```
src/
├── app/                # initialisation, routeur, providers globaux
├── features/
│   ├── auth/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── api/        # appels HTTP propres à la feature
│   │   ├── types.ts
│   │   └── index.ts    # API publique de la feature
│   └── orders/
├── shared/
│   ├── ui/             # design system : Button, Modal, Input...
│   ├── hooks/
│   ├── lib/            # utilitaires purs (dates, formats)
│   ├── api/            # client HTTP commun
│   └── config/
├── assets/
└── styles/
```

#### Règles : 

Une feature n'importe pas les éléments internes d'une autre feature : uniquement son `index.ts` . 

`shared/` ne dépend jamais de `features/` . 

Éviter les dossiers fourre-tout ( `utils/` , `helpers/` , `misc/` ) non catégorisés. 

Utiliser des alias d'import ( `@/features/...` ) plutôt que des chemins relatifs profonds ( `../../../` ). 

## 3. Conventions de code 

### 3.1 Nommage 

|Élément|Convention|Exemple|
|---|---|---|
|Composants|PascalCase|`UserCard.tsx`|
|Fonctions, variables|camelCase|`fetchUserOrders`|
|Constantes|UPPER_SNAKE_CASE|`MAX_RETRY_COUNT`|
|Hooks|préfixe<br>`use`|`useDebounce`|
|Types, interfaces|PascalCase|`OrderStatus`|
|Fichiers non-composants|kebab-case|`format-date.ts`|



2 / 10 

|Élément|Convention|Exemple|
|---|---|---|
|Booléens|préfixe<br>`is`,<br>`has`,<br>`can`|`isLoading`,<br>`hasError`|
|Gestionnaires|`handle`+ action / prop<br>`on`+|`handleSubmit`/|
|d'événements|action|`onSubmit`|



Les noms décrivent l'intention, pas l'implémentation ( `activeUsers` et non `filteredArray2` ). 

### 3.2 TypeScript 

- Activer `strict: true` dès le début du projet. 

- Interdire `any` (règle ESLint `no-explicit-any` ) ; préférer `unknown` puis un rétrécissement de type. 

- Typer les frontières (réponses d'API, props, stockage local), pas chaque variable locale évidente. 

- Valider les données externes à l'exécution (Zod, Valibot) : les types TypeScript disparaissent à la compilation. 

- Préférer les unions discriminées aux booléens multiples pour modéliser les états. 

```
type RequestState<T> =
```

- `| { status: 'idle' }` 

- `| { status: 'loading' }` 

- `| { status: 'success'; data: T }` 

- `| { status: 'error'; error: string };` 

### 3.3 Outillage obligatoire 

- **ESLint** (règles du framework, accessibilité `jsx-a11y` , imports triés). 

- **Prettier** : le formatage n'est jamais discuté en revue. 

- **EditorConfig** pour la cohérence entre éditeurs. 

- **Hooks Git** (Husky + lint-staged) : lint et formatage sur les fichiers modifiés avant commit. 

- **Commits conventionnels** ( `feat:` , `fix:` , `refactor:` , `docs:` ) pour générer le changelog. 

3 / 10 

## 4. Architecture des composants 

### 4.1 Typologie 

- **Composants de présentation** : reçoivent des props, n'ont pas d'effets de bord ni d'appels réseau. 

- **Composants conteneurs / pages** : orchestrent les données, appellent les hooks, assemblent les composants de présentation. 

- **Hooks personnalisés** : encapsulent la logique réutilisable (données, formulaires, abonnements). 

### 4.2 Règles 

- Un composant dépasse rarement 150 à 200 lignes ; au-delà, le découper. 

- Limiter les props (idéalement moins de 7) ; sinon regrouper ou utiliser la composition ( `children` , _slots_ ). 

- Éviter le _prop drilling_ sur plus de 2 niveaux : composition, contexte ou store. 

- Les composants sont **purs** par défaut : même props, même rendu. 

- Les effets ( `useEffect` , `watch` , abonnements) ont toujours une fonction de nettoyage lorsque nécessaire. 

- Ne pas dériver d'état à partir d'autres états : calculer la valeur dérivée au rendu (ou la mémoïser). 

- Utiliser des clés ( `key` ) stables et uniques dans les listes, jamais l'index si la liste peut changer. 

## 5. Gestion d'état 

#### Choisir le **niveau d'état le plus bas possible** : 

|Type d'état|Outil recommandé|
|---|---|
|État local d'un composant|`useState`,<br>`ref`|
|État partagé par quelques composants proches|remontée d'état, composition|
|État serveur (données distantes)|TanStack Query, SWR, RTK Query|
|État global d'interface (thème, utilisateur courant)|Context, Zustand, Pinia, Redux Toolkit|
|État d'URL (filtres, pagination, onglet)|paramètres de requête du routeur|
|État de formulaire|React Hook Form, VeeValidate, Formik|



4 / 10 

Principes : 

- **Ne pas copier l'état serveur dans un store global** : utiliser un outil de cache dédié (invalidation, revalidation, dédoublonnage des requêtes). 

- Mettre dans l'URL tout état qui doit être partageable ou survivre à un rechargement. Garder un état minimal et normalisé ; tout le reste se calcule. 

- Les mises à jour sont immuables. 

## 6. Communication avec l'API 

- Centraliser le client HTTP (instance unique avec base URL, en-têtes, intercepteurs) dans `shared/api` . 

- Exposer des fonctions typées par ressource, jamais des `fetch` dispersés dans les composants. 

- Gérer systématiquement les **trois états** : chargement, erreur, succès (et l'état vide). Définir des délais d'expiration ( _timeouts_ ) et annuler les requêtes obsolètes ( `AbortController` ). 

- Mettre en place un _retry_ avec _backoff_ uniquement pour les requêtes idempotentes. Centraliser la transformation erreur technique vers message utilisateur. 

- Utiliser l'optimistic UI avec retour arrière pour les actions fréquentes (j'aime, cocher une tâche). 

- Paginer, filtrer et trier côté serveur pour les gros volumes. 

- Ne jamais faire confiance à la forme de la réponse : la valider ou la typer à la frontière. 

```
export async function fetchOrders(signal?: AbortSignal): Promise<Order[]> {
  const res = await http.get('/orders', { signal });
  return orderListSchema.parse(res.data); // validation à l'exécution
}
```

## 7. Gestion des erreurs 

- Poser des **Error Boundaries** (ou équivalents) par zone fonctionnelle pour qu'une erreur ne casse pas toute la page. 

- Distinguer erreurs **attendues** (validation, 404, 401) et erreurs **inattendues** (bug). Afficher des messages compréhensibles, actionnables, sans détail technique. Journaliser les erreurs inattendues vers un outil d'observabilité (Sentry, Datadog) avec contexte (version, route, identifiant de session anonymisé). 

- Prévoir des pages dédiées : 404, 403, erreur serveur, hors-ligne. 

5 / 10 

## 8. Performance 

### 8.1 Indicateurs cibles (Core Web Vitals) 

|Indicateur|Objectif « bon »|
|---|---|
|LCP (Largest Contentful Paint)|≤ 2,5 s|
|INP (Interaction to Next Paint)|≤ 200 ms|
|CLS (Cumulative Layout Shift)|≤ 0,1|



### 8.2 Leviers 

- **Découpage du code** : chargement différé des routes et des composants lourds ( `React.lazy` , `import()` ). 

- **Poids du bundle** : analyser ( `source-map-explorer` , `webpack-bundle-analyzer` ), supprimer les dépendances inutiles, préférer les bibliothèques modulaires ( _treeshaking_ ). 

- **Images** : formats modernes (WebP, AVIF), `srcset` et `sizes` , `loading="lazy"` , dimensions explicites ( `width` / `height` ) pour éviter les décalages de mise en page. 

- **Polices** : `font-display: swap` , sous-ensembles, préchargement de la police critique. 

- **Rendu** : mémoïsation ciblée ( `memo` , `useMemo` , `useCallback` ) uniquement après mesure ; virtualisation des longues listes ; _debounce_ / _throttle_ des événements fréquents. 

- **Réseau** : cache HTTP ( `Cache-Control` , ETag), CDN, compression Brotli, HTTP/2 ou HTTP/3, `preconnect` vers les origines critiques. 

- **JavaScript** : limiter le travail sur le thread principal ; déporter les calculs lourds vers un _Web Worker_ . 

- **Rendu serveur / statique** (SSR, SSG, ISR) quand le SEO ou le premier affichage l'exigent. 

- Définir un **budget de performance** (taille du bundle, LCP) vérifié en CI. 

## 9. Accessibilité (a11y) 

- Objectif minimal : conformité **WCAG 2.2 niveau AA** . 

   - Utiliser le **HTML sémantique** ( `button` , `nav` , `main` , `label` , `ul` ) avant tout `div` avec `role` . 

6 / 10 

- Un élément cliquable est un `button` (action) ou un `a` (navigation), jamais un `div` cliquable. 

- Toute image informative a un `alt` pertinent ; `alt=""` pour les images décoratives. Chaque champ de formulaire a un `label` associé ; les erreurs sont liées au champ ( `aria-describedby` ) et annoncées ( `aria-live` ). 

- **Navigation clavier complète** : ordre de tabulation logique, focus visible, aucun piège de focus ; gestion du focus dans les modales et à chaque changement de route. 

- **Contrastes** : 4,5:1 pour le texte normal, 3:1 pour le grand texte et les composants d'interface. 

- Ne jamais transmettre une information par la seule couleur. 

- Respecter `prefers-reduced-motion` et `prefers-color-scheme` . 

- Tester avec lecteur d'écran (NVDA, VoiceOver), axe DevTools et Lighthouse. 

## 10. HTML et CSS 

- Approche **mobile-first** avec points de rupture basés sur le contenu. 

- Unités relatives ( `rem` , `%` , `fr` , `clamp()` ) ; `px` pour les bordures fines. 

- Mises en page avec **Flexbox** et **Grid** ; `container queries` pour les composants autonomes. 

- Définir des **design tokens** (couleurs, espacements, typographie, rayons, ombres) en variables CSS. 

- Choisir **une** stratégie de style et s'y tenir : CSS Modules, Tailwind, CSS-in-JS à l'extraction statique, ou BEM. 

- Éviter `!important` , les sélecteurs trop profonds et la dépendance à l'ordre d'import. Prévoir le mode sombre, l'impression et les langues écrites de droite à gauche si nécessaire. 

- Tester sur les navigateurs et appareils réellement ciblés (Browserslist + Can I Use). 

## 11. Formulaires 

- Validation **côté client pour l'ergonomie** , et toujours redoublée côté serveur. 

- Valider à la perte de focus ou à la soumission plutôt qu'à chaque frappe. 

- Messages d'erreur précis, proches du champ, avec le moyen de corriger. 

- Attributs natifs : `type` , `autocomplete` , `inputmode` , `required` , `pattern` . 

- Désactiver le bouton de soumission pendant l'envoi pour empêcher les doubles soumissions, et afficher l'état. 

- Conserver les saisies en cas d'erreur. 

7 / 10 

## 12. Internationalisation (i18n) 

- Aucune chaîne en dur dans les composants : fichiers de traduction (i18next, vue-i18n, FormatJS). 

- Utiliser `Intl` ( `DateTimeFormat` , `NumberFormat` , `PluralRules` ) pour dates, nombres, devises et pluriels. 

- Prévoir l'expansion du texte (+30 % en allemand ou en français) dans les mises en page. 

- Définir l'attribut `lang` sur `<html>` et sur les passages dans une autre langue. 

## 13. Tests 

#### Appliquer la **pyramide de tests** : 

|Niveau|Outils|Cible|
|---|---|---|
|Unitaires|Vitest, Jest|fonctions pures, hooks, logique<br>métier|
|Composants|Testing Library|comportement visible par<br>l'utilisateur|
|Intégration|Testing Library + MSW|écran complet avec API simulée|
|Bout en bout<br>(E2E)|Playwright, Cypress|parcours critiques (connexion,<br>paiement)|
|Visuels|Storybook + Chromatic,<br>Playwright|régressions d'interface|
|Accessibilité|axe-core, jest-axe|violations automatiques|



#### Bonnes pratiques : 

- **Tester le comportement, pas l'implémentation** : requêtes par rôle ou texte ( `getByRole` ), pas par classe CSS. 

- Simuler le réseau avec **MSW** plutôt que de mocker les modules internes. 

- Un test est indépendant, déterministe et lisible (schéma Arrange / Act / Assert). 

- Couvrir en priorité les parcours critiques et les cas limites ; le pourcentage de couverture est un indicateur, pas un objectif. 

- Corriger un bug commence par écrire le test qui le reproduit. 

8 / 10 

## 14. Documentation et Storybook 

- Documenter chaque composant partagé dans **Storybook** (états, variantes, accessibilité). 

- Un `README` par projet : prérequis, installation, scripts, architecture, conventions, déploiement. 

- Consigner les décisions structurantes dans des **ADR** ( _Architecture Decision Records_ ). 

- Commenter le _pourquoi_ , jamais le _quoi_ ; TSDoc pour les API publiques. 

## 15. Git, revues de code et livraison 

### 15.1 Git 

- Branches courtes ( `feature/...` , `fix/...` ) issues de la branche principale ; fusion fréquente. 

- Commits atomiques avec messages conventionnels. 

- Pull requests petites (moins de 400 lignes modifiées si possible) avec description, captures d'écran et plan de test. 

### 15.2 Revue de code 

Vérifier : exactitude, lisibilité, tests, accessibilité, performance, sécurité, absence de code mort. Les commentaires sont factuels et bienveillants ; les points mineurs de style relèvent des outils automatiques. 

### 15.3 Intégration et déploiement continus 

Pipeline minimal à chaque _pull request_ : 

1. Installation reproductible ( `npm ci` , lockfile versionné). 

2. Lint et vérification des types ( `tsc --noEmit` ). 

3. Tests unitaires et d'intégration. 

4. Build de production et contrôle du budget de taille. 

5. Audit des dépendances ( `npm audit` ) et analyse statique. 

6. Tests E2E et d'accessibilité sur un environnement de prévisualisation. 

Privilégier les déploiements progressifs ( _feature flags_ , _canary_ ) et la possibilité de **retour arrière rapide** . 

9 / 10 

## 16. Gestion des dépendances 

- Évaluer chaque nouvelle dépendance : taille, maintenance, licence, alternatives natives. 

- Versionner le fichier de verrouillage et mettre à jour régulièrement (Renovate, Dependabot). 

- Éviter les bibliothèques massives pour un besoin simple (ex. importer tout Lodash pour une seule fonction). 

- Épingler les versions critiques et lire les notes de version avant une mise à jour majeure. 

## 17. Observabilité en production 

- Suivi des erreurs JavaScript (Sentry) avec _source maps_ privées. 

- Mesure réelle des Web Vitals ( _Real User Monitoring_ ). 

- Analytique respectueuse du RGPD : consentement, minimisation, anonymisation. Journalisation côté client limitée et dépourvue de données personnelles. 

## 18. Checklist avant mise en production 

- Lint, types et tests passent en CI 

- Les états chargement, erreur et vide sont gérés 

- Parcours clavier et lecteur d'écran vérifiés 

- Core Web Vitals dans les objectifs sur appareil moyen de gamme 

- Responsive vérifié (mobile, tablette, bureau) 

- Aucune chaîne en dur, traductions complètes 

- Variables d'environnement et secrets vérifiés (voir le guide sécurité) 

- Source maps, suivi d'erreurs et analytique configurés 

- Plan de retour arrière défini 

- Documentation et changelog à jour 

## 19. Ressources 

- MDN Web Docs, web.dev, WCAG 2.2 (W3C), documentation officielle des frameworks. 

- Guide complémentaire : **Sécurité côté frontend** . 

10 / 10 

