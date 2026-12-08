# ASPEN — Frontend

Application frontend React de la plateforme ASPEN (gestion et simulation de projets), adaptée du template [Aurora Free](https://github.com/themewagon/aurora-free) (MIT). Authentification **OIDC via Keycloak** (Authorization Code + PKCE S256), client HTTP `fetch` typé, microservices Identity / Security / Project Management.

## Pile

React 19 · TypeScript (strict) · Vite 7 · React Router 7 · MUI 7 + Emotion · keycloak-js 26 · Vitest + Testing Library · Playwright.

**Prérequis** : Node.js ≥ 20.19 ou ≥ 22.12 (Vite 7), npm, Docker (pour Keycloak local).

## Démarrage rapide

```bash
npm ci
cp .env.example .env   # adapter si besoin — voir ci-dessous
npm run dev            # http://localhost:5005
```

### Environnement local complet (Keycloak)

```bash
docker compose up -d keycloak
```

Le realm `aspen` est importé automatiquement depuis `keycloak/aspen-realm.json` (H2 embarqué — **volatil**, réimporté à chaque démarrage).

Comptes de test :

| Utilisateur | Mot de passe | Rôles          |
| ----------- | ------------ | -------------- |
| `demo`      | `Demo1234!`  | `user`         |
| `admin`     | `Admin1234!` | `admin`,`user` |

Console admin Keycloak : `http://localhost:8080/admin` — `admin` / `admin`.

### Variables d'environnement (`.env`)

| Variable                                                                                  | Rôle                                                                                               |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `VITE_OIDC_ISSUER_URL`                                                                    | URL du realm, ex. `http://localhost:8080/realms/aspen`                                             |
| `VITE_OIDC_CLIENT_ID`                                                                     | Client public `aspen-frontend`                                                                     |
| `VITE_OIDC_REDIRECT_URI`                                                                  | Callback OIDC (défaut `<origin>/auth/callback`)                                                    |
| `VITE_OIDC_POST_LOGOUT_REDIRECT_URI`                                                      | Redirection post-logout (défaut `<origin>/login`)                                                  |
| `VITE_OIDC_REALM`                                                                         | Nom du realm si l'issuer n'est pas standard                                                        |
| `VITE_DISABLE_AUTH=true`                                                                  | **Dev uniquement** — coupe OIDC pour parcourir l'UI sans Keycloak. Jamais en production.           |
| `VITE_IDENTITY_API_BASE_URL` / `VITE_SECURITY_API_BASE_URL` / `VITE_PROJECT_API_BASE_URL` | Base URLs des microservices (stub « contrat à confirmer » tant que les OpenAPI ne sont pas livrés) |

## Commandes

```bash
npm run lint        # eslint --max-warnings 0
npm run typecheck   # tsc --noEmit (strict)
npm test            # vitest run (unitaire)
npm run test:e2e    # playwright test (E2E)
npm run build       # build de production
npm run pretty      # prettier --write .
```

### Tests E2E OIDC

`e2e/oidc.spec.ts` exécute le parcours réel login `demo` → callback → `/app` → logout contre le realm local. Il est **auto-skippé** si Keycloak ne répond pas (CI sans Keycloak). Identifiants surchargeables via `E2E_KC_USER` / `E2E_KC_PASS`.

```bash
docker compose up -d keycloak
npm run test:e2e
```

## Structure

```
src/
  auth/            # config Keycloak, RequireAuth, statut compte
  providers/       # AuthProvider (session OIDC, tokens en mémoire)
  services/http/   # client fetch typé (Bearer, corrélation, timeouts, erreurs)
  services/{identity,security,project-management}/  # clients par microservice (stubs contrat)
  features/        # écrans métier par domaine (en cours de livraison)
  routes/          # paths, sitemap, router (public /app/* gardé par RequireAuth)
  lib/auth-return-to.ts  # retour post-login + drapeau session expirée (sessionStorage)
keycloak/          # realm aspen (import Docker)
e2e/               # smoke + OIDC Playwright
docs/_index/       # index exigences / traçabilité / questions ouvertes
```

## Règles clés

- Tokens **uniquement en mémoire** — jamais `localStorage`/`sessionStorage` (garde-fou `no-storage.test.ts`).
- Aucun secret dans le bundle ; les `VITE_*` sont publiques.
- Guards = UX seulement ; le backend reste l'autorité (SEC-01/02).
- Endpoints non confirmés = stubs typés « contrat à confirmer » — ne jamais inventer un contrat.

Voir `AGENTS.md` pour le protocole de travail complet et `docs/_index/TRACEABILITY.md` pour le suivi des exigences.
