# 00 — Index de travail ASPEN frontend

Index de référence pour toute tâche sur `aspen-frontend`. Il remplace la relecture intégrale des documents sources : on lit l'index, puis uniquement les exigences, règles et sections concernées.

## Sources (lecture seule, ne jamais modifier)

| Source | Rôle |
|---|---|
| `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md` | PRD v1.0 — décisions établies (§18.1), exigences AUR-*, phasage §15 |
| `docs/PRD_ASPEN_Integration_Keycloak_v1_0.md` | PRD v1.0 Keycloak — décisions DEC-KC-*, exigences KC-F/KC-S/KC-NF, parcours §6, points OPEN-01…12 |
| `docs/Bonnes pratiques de développement frontend.md` | Guide qualité (BP) — règles de développement **frontend uniquement** |
| `docs/Sécurité côté frontend.md` | Guide sécurité (SEC) — règles de sécurité **frontend uniquement** |
| `docs/PROMPT.md` | Mission et protocole de travail (index Aurora) |
| `docs/PROMPT_KEYKCLOACK.md` | Mission et protocole de travail (index Keycloak + backend) |
| `docs/index/aurora-inventory.md` | Inventaire classé du code Aurora existant |

> Écart connu : les PROMPT citent `docs/references/*` ; les sources sont en réalité à la racine de `docs/`. Voir `decisions-and-conflicts.md`.
>
> Périmètre des guides BP/SEC : **frontend React/TypeScript uniquement**. Les modules backend (Spring Boot) et infra (Docker/Keycloak) ne relèvent que des exigences des PRD — voir `proposed-backend-conventions.md` pour toute convention backend proposée (statut « À VALIDER »).

## Fichiers de l'index et rôle

| Fichier | Contenu | Quand le lire |
|---|---|---|
| `requirements.md` | Les 35 exigences AUR (fonctionnelles + NFR) : résumé, priorité, critère d'acceptation, module, phase, statut, règles applicables | Début de chaque tâche, pour identifier les exigences couvertes |
| `rules-dev.md` | Règles actionnables du guide BP, numérotées BP-01…, avec contrôle concret proposé | Avant d'écrire du code |
| `rules-security.md` | Règles actionnables du guide SEC, numérotées SEC-01… | Avant d'écrire du code, et à chaque revue |
| `modules.md` | Cartographie des modules : domaines frontend (PRD Aurora) **et** modules Keycloak/backend (PRD Keycloak, hors dépôt courant sauf mention) : routes, backend, dépendances, critères de sortie, ordre d'implémentation | Pour situer le module visé et ses dépendances |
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

1. Décisions établies des PRD (PRD Aurora §18.1, DEC-KC-001…009)
2. Exigences de sécurité des PRD (KC-S-*) et guide SEC
3. Autres exigences des PRD (AUR-*, KC-F-*, KC-NF-*)
4. Guide BP

Un conflit n'est jamais tranché en silence : il est consigné dans `decisions-and-conflicts.md`.

## Règle d'usage

- Les statuts dans `requirements.md` (`à faire` / `en cours` / `fait`) sont mis à jour à chaque tâche.
- Les IDs sont stables : ne jamais renuméroter une règle BP/SEC ou une exigence AUR/KC.
- Toute nouvelle exigence ou règle découverte est ajoutée avec le prochain ID libre.
- Les modules marqués « hors dépôt courant » (backend Spring Boot, Keycloak serveur) sont indexés mais ne se codent pas dans `aspen-frontend` ; leur implémentation se fait dans leurs dépôts respectifs.
