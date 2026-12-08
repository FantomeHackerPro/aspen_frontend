# OPEN_QUESTIONS — Points ouverts et défauts recommandés

Points issus des PRD (PRD-A §18.2, PRD-KCF §11) et de l'implémentation. **Règle du prompt** : ne pas bloquer — implémenter avec le défaut recommandé, isolé derrière une abstraction facile à changer, marqué **« À VALIDER »**.

Renvois : `docs/index/decisions-and-conflicts.md` (Q-01…11, C-01…13) pour le détail des arbitrages déjà consignés.

## OIDC / session

### OQ-1 — Bibliothèque OIDC et version — À VALIDER
- **Options** : a) `keycloak-js` direct (actuel, 26.2.5) ; b) `react-keycloak-js` ; c) autre.
- **Défaut recommandé** : **a) `keycloak-js`** — déjà en place, reference PRD-A §4.1, fine couche React maison ; version épinglée (NFR-002).
- **Impact** : tout le module M2/M3 ; changer = refonte `AuthProvider`.

### OQ-2 — SPA directe vs BFF — À VALIDER
- **Options** : a) SPA + tokens mémoire (actuel) ; b) BFF (cookie HttpOnly, tokens côté serveur).
- **Défaut recommandé** : **a)** — PRD-A impose mémoire, SEC-18 le recommande aussi mais le BFF exige un backend de session absent ; réévaluer en phase 6 (C-01/C-13).
- **Impact** : stockage tokens, logout, CSP ; abstraction = `AuthProvider` + `token.ts`.

### OQ-3 — Durées access/refresh token et renouvellement — À VALIDER
- **Options** : a) access court (~5 min) + `updateToken(minValidity)` + redirect si échec ; b) `silentCheckSso` iframe ; c) sessions longues.
- **Défaut recommandé** : **a)** — pas d'iframe tiers (cookies tiers bloqués Safari), `updateToken` déjà câblé ; rafraîchissement transparent avant expiration.
- **Impact** : `AuthProvider.getAccessToken`, politique 401 ; à aligner avec la config realm (access token lifespan).

### OQ-4 — URI frontend/callback exactes par environnement — À VALIDER
- **Options** : a) `<origin>/auth/callback` par env via `VITE_OIDC_REDIRECT_URI` ; b) URI fixe par env documentée.
- **Défaut recommandé** : **a)** — déjà implémenté (`oidcRedirectUri()`), valeurs par env dans `.env.example` ; allowlist côté realm.
- **Impact** : config realm Keycloak par environnement (OPEN-02 backend).

### OQ-5 — Renouvellement silencieux / session expirée — À VALIDER
- **Options** : a) `updateToken` + redirect login si refresh expiré ; b) iframe silent SSO ; c) page « session expirée » dédiée.
- **Défaut recommandé** : **a) + c)** — redirect automatique, avec message « session expirée » si retour avec erreur OIDC.
- **Impact** : UX M6/M12 ; pas de cookie tiers.

## Compte ASPEN / Identity

### OQ-6 — Statuts de compte canoniques — À VALIDER
- **Options** : a) enum complet `PENDING, APPROVED, REJECTED, SUSPENDED, DISABLED, PROVISIONING_FAILED` ; b) sous-ensemble `pending/suspended/disabled` (PRD-A).
- **Défaut recommandé** : **a)** côté Identity ; frontend = blocage générique pour tout statut ≠ actif (C-10).
- **Impact** : type `AccountLifecycleStatus` (stub) ; mapping dans `account.ts` + `RequireAuth`.

### OQ-7 — Contrat Identity Service (profil, statut, demande d'accès) — BLOQUANT
- **Options** : a) OpenAPI disponible → générer types ; b) types manuels + stubs ; c) attendre.
- **Défaut recommandé** : **b)** — stubs « contrat à confirmer » déjà en place ; à remplacer dès OpenAPI (Q-04).
- **Impact** : M7, M10, AUR-012/015, KCF-010/013 — **bloque la validation E2E du statut compte**.

### OQ-8 — Endpoint de soumission demande d'accès — À VALIDER
- **Options** : a) `POST /access-requests` Identity ; b) endpoint Security ; c) formulaire mailto.
- **Défaut recommandé** : **a)** — cohérent avec KC-F-014 (PRD backend) ; stub en attendant contrat.
- **Impact** : M10 ; page `/access-request` actuellement informative.

## Permissions / navigation

### OQ-9 — Modèle de permissions frontend et refresh — À VALIDER
- **Options** : a) fetch permissions au login + re-fetch sur 403 ; b) fetch à chaque navigation ; c) cache session.
- **Défaut recommandé** : **a)** — cache mémoire uniquement (SEC-28), re-fetch sur 403/changement de rôle (Q-05).
- **Impact** : menus conditionnés (M13), affichage actions ; **backend reste autorité** (KCF-014).

### OQ-10 — Contrat Security Service — BLOQUANT (phase 5)
- **Options** : a) OpenAPI disponible ; b) types manuels + stubs.
- **Défaut recommandé** : **b)** — stub `getMyPermissions` en place.
- **Impact** : AUR-016, menus/admin — **bloque phase 5**.

## Environnements / infra

### OQ-11 — Domaines, HTTPS, reverse proxy, DNS/TLS — BLOQUANT (déploiement)
- **Options** : a) sous-domaine dédié + proxy SPA fallback + TLS ; b) même domaine que les API.
- **Défaut recommandé** : **a)** — PRD-A §14, SEC-24 ; à confirmer avec l'infra (Q-01/OPEN-02).
- **Impact** : `VITE_BASENAME`, redirect URIs, CSP `connect-src`, hébergement — **bloque la mise en production**.

### OQ-12 — Hébergement et pipeline CI/CD — À VALIDER
- **Options** : a) GitHub Actions + hébergement statique + Sentry ; b) autre.
- **Défaut recommandé** : **a)** — CI en place (`.github/workflows/ci.yml`) ; Sentry/RUM à ajouter (BP-70).
- **Impact** : déploiement, observabilité, budgets perf.

## UX / produit

### OQ-13 — Pages Keycloak personnalisées (thème ASPEN) + MFA — À VALIDER
- **Options** : a) thème KC aux couleurs ASPEN, MFA admins d'abord ; b) pages KC par défaut ; c) MFA tous.
- **Défaut recommandé** : **a)** — PRD-KCF §7/§11 ; MFA = Should (KCF-018 backend).
- **Impact** : realm KC (hors code frontend) ; aucun impact React.

### OQ-14 — Persistance préférences thème — À VALIDER
- **Options** : a) localStorage seul ; b) profil Identity ; c) local + sync.
- **Défaut recommandé** : **a)** — non sensible (SEC-28) ; sync si ID expose un contrat (Q-06).
- **Impact** : `modeStorageKey: 'aspen-mode'` déjà en place.

### OQ-15 — Google SSO et demande d'accès Google — À VALIDER
- **Options** : dépend realm KC (IdP Google + broker) + workflow approbation backend.
- **Défaut recommandé** : configurer IdP Google dans realm local pour tests ; workflow approbation = OPEN-08 backend.
- **Impact** : KCF-013, AUR-013/014, AT-KC-006/007/008 ; **frontend déjà prêt** (pas de flux Google direct).

### OQ-16 — Matrice navigateurs + seuils perf — À VALIDER
- **Options** : a) WCAG 2.2 AA, 2 dernières versions navigateurs, LCP≤2,5s/INP≤200ms/CLS≤0,1 ; b) autre.
- **Défaut recommandé** : **a)** — BP §8/§9 + PRD-A §5.3/§11 (Q-09).
- **Impact** : tests navigateurs, budgets CI, a11y.

## Récapitulatif — ce qui bloque quoi

| Bloquant | Module(s) | Déblocage |
|---|---|---|
| OQ-7 (contrat Identity) | M7, M10, AUR-012/015, KCF-010/013 | OpenAPI Identity |
| OQ-10 (contrat Security) | M13 menus, phase 5 | OpenAPI Security |
| Q-04 (OpenAPI PM) | features/*, AUR-017 | OpenAPI PM |
| OQ-11 (domaines/HTTPS) | déploiement, CSP | décision infra |
| OQ-6 (enum statuts) | M7 mapping | décision métier/Identity |
| OQ-3/OQ-5 (durées tokens, renouvellement) | M3, M6 | config realm + validation |
