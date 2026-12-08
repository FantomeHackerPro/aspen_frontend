# 00 — Index de travail ASPEN frontend

Index de référence pour toute tâche sur `aspen-frontend`. Il remplace la relecture intégrale des documents sources : on lit l'index, puis uniquement les exigences, règles et sections concernées.

## Sources (lecture seule, ne jamais modifier)

| Source | Rôle |
|---|---|
| `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md` | PRD v1.0 — décisions établies (§18.1), exigences AUR-*, phasage §15 |
| `docs/Bonnes pratiques de développement frontend.md` | Guide qualité (BP) — règles de développement |
| `docs/Sécurité côté frontend.md` | Guide sécurité (SEC) — règles de sécurité |
| `docs/PROMPT.md` | Mission et protocole de travail |
| `docs/index/aurora-inventory.md` | Inventaire classé du code Aurora existant |

> Écart connu : `PROMPT.md` cite `docs/references/*` ; les sources sont en réalité à la racine de `docs/`. Voir `decisions-and-conflicts.md`.

## Fichiers de l'index et rôle

| Fichier | Contenu | Quand le lire |
|---|---|---|
| `requirements.md` | Les 35 exigences AUR (fonctionnelles + NFR) : résumé, priorité, critère d'acceptation, module, phase, statut, règles applicables | Début de chaque tâche, pour identifier les exigences couvertes |
| `rules-dev.md` | Règles actionnables du guide BP, numérotées BP-01…, avec contrôle concret proposé | Avant d'écrire du code |
| `rules-security.md` | Règles actionnables du guide SEC, numérotées SEC-01… | Avant d'écrire du code, et à chaque revue |
| `modules.md` | Cartographie des domaines frontend : routes, backend, dépendances, critères de sortie, ordre d'implémentation | Pour situer le module visé et ses dépendances |
| `decisions-and-conflicts.md` | Conflits entre documents tranchés selon la hiérarchie PRD > SEC > BP ; points à arbitrer ; dépendances externes manquantes | En cas de doute, avant toute décision structurante |
| `aurora-inventory.md` | Inventaire du code Aurora : chaque élément classé RÉUTILISER / ADAPTER / REMPLACER / RETIRER | Avant de créer un composant ou une page (réutiliser avant de créer) |

## Ordre de lecture recommandé

1. `requirements.md` — repérer les IDs d'exigences de la tâche.
2. `modules.md` — section du module concerné (routes, backend, dépendances).
3. `rules-dev.md` et `rules-security.md` — uniquement les règles citées par les exigences/modules.
4. `aurora-inventory.md` — vérifier si un composant Aurora existe déjà.
5. `decisions-and-conflicts.md` — seulement si un point d'arbitrage bloque.

Ne pas relire les documents sources en entier : l'index est la porte d'entrée. En cas de doute sur une règle, suivre la référence `fichier + §section` vers la source.

## Hiérarchie en cas de conflit

1. PRD (décisions établies, §18.1)
2. Guide sécurité
3. Guide bonnes pratiques

Un conflit n'est jamais tranché en silence : il est consigné dans `decisions-and-conflicts.md`.

## Règle d'usage

- Les statuts dans `requirements.md` (`à faire` / `en cours` / `fait`) sont mis à jour à chaque tâche.
- Les IDs sont stables : ne jamais renuméroter une règle BP/SEC ou une exigence AUR.
- Toute nouvelle exigence ou règle découverte est ajoutée avec le prochain ID libre.
