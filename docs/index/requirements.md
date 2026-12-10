# Exigences ASPEN

Références : `PRD-A` = `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md`, `PRD-KC` = `docs/PRD_ASPEN_Integration_Keycloak_v1_0.md`, `BP-xx` = `rules-dev.md`, `SEC-xx` = `rules-security.md`. Mettre à jour la colonne **Statut** à chaque tâche.

Statuts : `à faire` / `en cours` / `fait` / `hors dépôt` (module indexé mais implémenté dans un autre dépôt — backend Spring Boot, serveur Keycloak).

> La table AUR conserve la colonne **Phase** (phasage PRD-A §15) ; les tables KC utilisent **Couche** (frontend / backend / infra / keycloak) conformément au prompt Keycloak. Les règles BP/SEC ne s'appliquent qu'au frontend.

## AUR — Exigences frontend (PRD-A §10/§11)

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
| AUR-011 | Login = OIDC Authorization Code + PKCE | Must | Aucun mot de passe collecté par le frontend ASPEN | authentication | 3 | partiel (`keycloak-js` 26, `pkceMethod: 'S256'`, `onLoad: 'check-sso'`, client public, tokens en mémoire ; **écart assumé C-15** : un flux classique e-mail/mot de passe par grant `password` a été ajouté sur arbitrage utilisateur — le critère « aucun mot de passe collecté » n'est plus satisfait) | SEC-16, SEC-17, SEC-42 |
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
| AUR-024 | Appels API et événements d'interface testés | Must | Tests unitaires et intégration couvrent les parcours critiques | transverses (tests) | 6 | fait (Vitest+RTL : client HTTP ×13, AuthProvider ×17, LoginForm ×6, password-grant ×10, RequireAuth, ModulePlaceholder ; Playwright smoke ×3 + oidc ×3 **exécutés et verts (6/6)** contre le realm local — auto-skippés sans Keycloak) | BP-56 à BP-60 |
| AUR-025 | Build frontend reproductible et configurable par environnement | Must | Build production sans secrets ni dépendance aux données locales | app/core, build | 6 | partiel (npm ci + lockfile unique + CI Node 22 ; `npm run build` **vérifié localement** le 2026-12-10 — Node 26.14.0, Vite 7 OK ; reste l'inspection du bundle sans secret) | BP-64, BP-67 ; SEC-37, SEC-39 |
| AUR-NFR-001 | TypeScript/TSX pour les nouveaux développements | Must | Code nouveau typé ; exceptions documentées | transverses | 1–2 | fait (strict + noUnused* activés, 0 erreur) | BP-06 à BP-09 |
| AUR-NFR-002 | Dépendances maîtrisées et verrouillées | Must | Lockfile versionné ; mises à jour contrôlées | app/core | 1 | en cours (npm retenu — Q-11 ; `pnpm-lock.yaml` à supprimer ; 29 vulnérabilités npm audit à traiter) | BP-66 à BP-69 ; SEC-34, SEC-35 |
| AUR-NFR-003 | Aucun secret backend ni client OIDC confidentiel dans le frontend | Must | Inspection config + bundle sans secret | transverses | permanent | à faire | SEC-03, SEC-37, SEC-38 |
| AUR-NFR-004 | Tokens non stockés dans localStorage | Must | Tests/revue confirment la politique de stockage | authentication | 3 | partiel (garde-fou Vitest `src/auth/no-storage.test.ts` : aucun `localStorage`/`sessionStorage`/`indexedDB` dans `src/auth` et `src/services/http` ; sessions SSO et classiques en mémoire ; seules des préférences UI non sensibles utilisent le stockage ailleurs — C-08) | SEC-18, SEC-28, SEC-29 |
| AUR-NFR-005 | Erreurs sans divulgation d'informations sensibles | Must | Messages utilisateurs distincts des détails techniques | transverses (http, erreurs) | 4–6 | à faire | SEC-40 ; BP-31 |
| AUR-NFR-006 | Performances de navigation et de rendu surveillées | Should | Mesures de build et de performance établies | transverses | 6 | à faire | BP-33 à BP-40, BP-70 |
| AUR-NFR-007 | Composants communs réutilisables et documentés | Must | Domaines utilisent le design system partagé | transverses (components/ui) | 2 | à faire | BP-15, BP-16, BP-61 |
| AUR-NFR-008 | Environnements local, test/staging, production configurables | Must | URLs et paramètres non codés en dur | app/core | 4 | à faire | SEC-37, SEC-39 ; BP-64 |
| AUR-NFR-009 | Compatible avec les navigateurs modernes ciblés | Must | Matrice de navigateurs et tests confirmés | transverses | 6 | à faire | BP-51, BP-32 |
| AUR-NFR-010 | Accessibilité et responsive vérifiés sur parcours essentiels | Must | Checklist de validation documentée | transverses | 2, 6 | à faire | BP-41 à BP-46, BP-47 ; PRD §5.3 |

## KC-F — Exigences fonctionnelles Keycloak (PRD-KC §7)

| ID | Résumé | Priorité | Critère d'acceptation | Module(s) | Couche | Statut | Règles BP/SEC applicables | Doublon/recoupement |
|---|---|---|---|---|---|---|---|---|
| KC-F-001 | Realm `aspen` isolant utilisateurs/clients/IdP | Must | Realm dédié opérationnel | KC-REALM | keycloak | en cours (realm JSON + import local `keycloak/aspen-realm.json`, compose ; à durcir : Postgres, secrets, thème) | — | AUR-011 (préreq OIDC) |
| KC-F-002 | Client OIDC public `aspen-frontend` sans secret | Must | Client public configuré, PKCE | KC-REALM | keycloak | fait en local (client `aspen-frontend` dans realm JSON) | SEC-16/17 | AUR-011 |
| KC-F-003 | Authorization Code Flow + PKCE S256 | Must | Flux OIDC standard avec PKCE | authentication (front), KC-REALM | frontend + keycloak | en cours (`keycloak-js` S256 en place ; à valider E2E contre realm local) | SEC-16, SEC-42 | AUR-011, KC-S-001 |
| KC-F-004 | Pages Keycloak au thème ASPEN sans perdre protections natives | Must | Login/thème KC personnalisés | KC-REALM | keycloak | à faire | — | AUR-005 (cohérence marque) |
| KC-F-005 | JWT signés avec claims nécessaires aux API | Must | Tokens émis par realm `aspen` | KC-REALM | keycloak | en cours (audience mapper `aspen-api` dans realm JSON ; contrat claims §9 à valider — OPEN-04) | — | KC-F-006/007 |
| KC-F-006 | JWKS exposé via métadonnées OIDC | Must | `/.well-known/openid-configuration` + JWKS joignables | KC-REALM, KC-RESOURCE-SERVER | keycloak + backend | fait côté KC local (discovery 200 vérifié) ; consommation backend hors dépôt | — | KC-F-007 |
| KC-F-007 | Validation locale JWT (signature, issuer, audience, exp) par chaque API | Must | 3 services valident sans appel KC par requête | KC-RESOURCE-SERVER | backend | hors dépôt | — | KC-NF-002, KC-S-004 |
| KC-F-008 | Frontend récupère profil + statut via Identity Service | Must | Profil/statut ASPEN après login | identity/profile, authentication | frontend | partiel (stub `fetchAccountStatus` ; contrat ID absent Q-04) | BP-23/24/29 | AUR-012, AUR-015 |
| KC-F-009 | Compte ASPEN non actif bloqué des fonctions protégées | Must | Blocage effectif même si KC authentifie | KC-ACCOUNT-STATUS (autorité), RequireAuth (UX) | backend + frontend | partiel (garde frontend en place ; blocage backend hors dépôt — OPEN-07) | SEC-02 | AUR-012 |
| KC-F-010 | Identity Service administre Keycloak via Admin REST API | Must | Opérations autorisées via client technique | KC-IDENTITY-ADMIN | backend | hors dépôt | — | KC-F-011 |
| KC-F-011 | Client technique en Client Credentials, privilèges minimaux | Must | Secrets injectés, droits limités | KC-IDENTITY-ADMIN, KC-REALM | backend + keycloak | hors dépôt (client `aspen-api` bearer-only créé dans realm JSON, non utilisé) | — | KC-S-006 |
| KC-F-012 | Google IdP via Identity Brokering OIDC dans Keycloak | Must | Connexion Google → tokens realm ASPEN | KC-REALM | keycloak | partiel (IdP `google` ajouté au realm JSON — identifiants Google à remplacer ; frontend : `loginWithIdp('google')` + bouton gated `VITE_OIDC_GOOGLE_ENABLED` — projet OAuth Google requis) | — | AUR-013 |
| KC-F-013 | Liaison Google sécurisée, pas sur simple égalité d'e-mail | Must | Procédure explicite et traçable | KC-ACCESS-REQUEST, KC-IDENTITY-ADMIN | backend | hors dépôt | — | AT-KC-007 |
| KC-F-014 | Demande d'accès pour nouveaux utilisateurs Google (approbation + provisioning) | Must | Aucun accès actif avant approbation | KC-ACCESS-REQUEST | backend + frontend (`/access-request`) | partiel (page frontend informative ; workflow backend hors dépôt) | — | AUR-014, AT-KC-008 |
| KC-F-015 | Logout OIDC + nettoyage état local frontend | Must | Session KC terminée, état purgé | authentication | frontend | en cours (`logout()` unifié : SSO → `keycloak.logout` ; session classique → `revokePasswordSession` + purge état ; post-logout URI à valider E2E) | SEC-21 | AUR-010 (inclus) |
| KC-F-016 | Événements sessions/audit collectables, sécurisés, dédupliqués | Should | Collecte + dédup fonctionnelles | KC-EVENTS-AUDIT | backend/infra | hors dépôt | — | KC-NF-005 |
| KC-F-017 | Réconciliation Identity↔Keycloak sans devenir source des sessions | Should | Réconciliation idempotente | KC-IDENTITY-ADMIN | backend | hors dépôt | — | KC-F-016 |
| KC-F-018 | Architecture compatible MFA ultérieure | Should | MFA activable sans refonte | KC-REALM | keycloak | à faire (rien à coder ; à vérifier lors config realm) | — | — |
| KC-F-019 | Vérification e-mail et récupération mot de passe par Keycloak | Must | Flux KC natifs fonctionnels | KC-REALM | keycloak | en cours (`resetPasswordAllowed`, `loginWithEmailAllowed` dans realm JSON ; e-mail non configuré en local) | — | — |
| KC-F-020 | Rôles/scopes techniques documentés sans dupliquer permissions métier | Must | Doc rôles/scopes à jour | KC-REALM, transverses | keycloak + frontend | partiel (rôles `aspen_user` + `security.role.read/manage`, `security.permission.manage` alignés sur le guide dans realm JSON ; doc rôles/scopes à produire — OPEN-04) | — | AUR-016 (SEC = autorité métier) |

## KC-S — Exigences de sécurité (PRD-KC §11)

| ID | Résumé | Priorité | Critère d'acceptation | Module(s) | Couche | Statut | Règles BP/SEC applicables | Doublon/recoupement |
|---|---|---|---|---|---|---|---|---|
| KC-S-001 | AuthCode + PKCE S256 pour le client navigateur | Must | PKCE S256 vérifié côté KC | authentication, KC-REALM | frontend + keycloak | en cours (S256 côté front ; `pkce.code.challenge.method=S256` dans realm) | SEC-16, SEC-42 | KC-F-003 |
| KC-S-002 | Aucun client secret dans le frontend | Must | Aucun secret dans le bundle | authentication | frontend | fait (client public, `VITE_*` publiques, `.env` ignoré) | SEC-03, SEC-37 | AUR-NFR-003 |
| KC-S-003 | Redirect/post-logout/web origins strictement autorisés | Must | Allowlist par environnement | KC-REALM, routes | keycloak + frontend | en cours (`localhost:5005` only en local ; multi-env à définir — OPEN-02) | SEC-24 | — |
| KC-S-004 | Validation signature/issuer/audience/exp dans chaque API | Must | JWT invalide → 401 | KC-RESOURCE-SERVER | backend | hors dépôt | — | KC-F-007 |
| KC-S-005 | Aucun token Google accepté directement par les API | Must | API rejettera un token Google | KC-RESOURCE-SERVER | backend | hors dépôt | — | KC-F-012 |
| KC-S-006 | Secrets Admin API protégés, privilèges minimaux | Must | Pas de secret en clair, droits minimaux | KC-IDENTITY-ADMIN | backend + keycloak | hors dépôt | SEC-36/38 (si code front concerné) | KC-F-011 |
| KC-S-007 | Aucun mot de passe/code/token/secret dans les logs | Must | Audit des logs | transverses | toutes | à faire (frontend : `ApiError` ne logge pas le token ; revue logs à faire — AT-KC-013) | SEC-40 | — |
| KC-S-008 | HTTPS hors local, protection échanges interservices | Must | TLS en test/prod | KC-INFRA | infra | à faire (OPEN-02 ; local = HTTP autorisé PRD-KC §10.2) | SEC-24 | — |
| KC-S-009 | Contrôles state, nonce, PKCE contre rejeu/substitution | Must | Paramètres OIDC vérifiés | authentication | frontend | en cours (keycloak-js gère state/nonce ; à tester E2E — AT-KC-001) | SEC-16, SEC-17 | KC-F-003 |
| KC-S-010 | Minimisation données personnelles dans claims et journaux | Must | Claims/logs minimaux | KC-REALM, transverses | keycloak + frontend | à faire (claims actuels = email/name ; revue nécessaire) | SEC-10/11 (minimisation) | — |
| KC-S-011 | Fail closed si contrôle d'autorisation obligatoire indisponible | Must | Refus si Security Service down | KC-SECURITY-INTEROP | backend | hors dépôt | SEC-02 | — |
| KC-S-012 | Rotation clés et secrets documentée | Must | Procédure rotation documentée | KC-INFRA, KC-IDENTITY-ADMIN | infra + backend | à faire (AT-KC-010 pour JWKS) | — | — |
| KC-S-013 | Données session (IP, User-Agent) accès restreint + durée définie | Must | Conservation définie | KC-REALM, KC-EVENTS-AUDIT | keycloak + backend | à faire (OPEN-10) | — | — |

## KC-NF — Exigences non fonctionnelles (PRD-KC §12)

| ID | Résumé | Priorité | Critère d'acceptation | Module(s) | Couche | Statut | Règles BP/SEC applicables | Doublon/recoupement |
|---|---|---|---|---|---|---|---|---|
| KC-NF-001 | Disponibilité : healthchecks + redémarrage/restauration | Must | KC + Postgres redémarrent sans perte | KC-INFRA | infra | en cours (healthcheck compose présent ; **pas de Postgres ni volume — H2 volatile** ; sauvegarde à faire) | — | AT-KC-012 |
| KC-NF-002 | Performance : validation JWT locale, pas d'appel KC par requête | Must | AUCun appel réseau KC par requête métier | KC-RESOURCE-SERVER | backend | hors dépôt | BP-23 (n/a backend) | KC-F-007 |
| KC-NF-003 | Scalabilité : ressources KC et microservices évolutives indépendamment | Should | Dimensionnement indépendant | KC-INFRA | infra | à faire | — | — |
| KC-NF-004 | Maintenabilité : versions et config documentées, reproductibles | Must | Compose + realm JSON versionnés (fait en local) ; durcissement prod à faire | KC-INFRA | infra | en cours | — | OPEN-01 |
| KC-NF-005 | Observabilité : logs structurés, métriques, corrélation sans secrets | Should | Logs propres + corrélation ID | KC-EVENTS-AUDIT, transverses | backend + frontend | partiel (`X-Correlation-ID` côté front ; logs backend hors dépôt) | SEC-40, BP-70 | — |
| KC-NF-006 | Résilience : panne KC bloque nouvelles auth sans corrompre le métier | Must | Comportement dégradé propre | KC-INFRA, authentication | infra + frontend | à faire (page erreur à prévoir ; `ApiError`/NetworkError en place) | — | PRD-KC §13 |
| KC-NF-007 | Confidentialité : données perso minimisées, durées définies | Must | Rétention définie | KC-REALM, KC-EVENTS-AUDIT | keycloak + backend | à faire (OPEN-10) | SEC-10 | — |
| KC-NF-008 | Compatibilité : versions KC/Java/Spring/OIDC épinglées | Must | Versions documentées | KC-INFRA | infra + backend | en cours (KC 26.0 épinglé ; Spring Security côté backend hors dépôt) | — | OPEN-01 |

## AT-KC — Critères d'acceptation (PRD-KC §15)

| ID | Scénario | Couche | Statut | Module(s) |
|---|---|---|---|---|
| AT-KC-001 | Connexion OIDC AuthCode+PKCE | frontend + keycloak | en cours (E2E à exécuter : login `demo` sur realm local) | authentication, KC-REALM |
| AT-KC-002 | Protection API : JWT valide accepté, invalide/expiré/mauvaise audience rejeté | backend | hors dépôt | KC-RESOURCE-SERVER |
| AT-KC-003 | Aucun client secret dans les artefacts React | frontend | fait (`dist/` inspectable ; realm JSON = config publique locale) | authentication |
| AT-KC-004 | Utilisateur KC non actif ASPEN bloqué | backend + frontend | partiel (garde front OK ; blocage backend hors dépôt) | KC-ACCOUNT-STATUS |
| AT-KC-005 | Identity provisionne/désactive via client limité | backend | hors dépôt | KC-IDENTITY-ADMIN |
| AT-KC-006 | Google SSO : token final émis par realm ASPEN | keycloak + frontend | à faire (IdP Google absent) | KC-REALM |
| AT-KC-007 | Pas de liaison Google sur simple égalité d'e-mail | backend | hors dépôt | KC-ACCESS-REQUEST |
| AT-KC-008 | Nouvel utilisateur Google sans accès actif avant approbation | backend + frontend | partiel | KC-ACCESS-REQUEST, `/access-request` |
| AT-KC-009 | Logout OIDC + état frontend nettoyé | frontend | en cours (à tester E2E) | authentication |
| AT-KC-010 | Rotation JWKS : services acceptent nouvelle clé | backend | hors dépôt | KC-RESOURCE-SERVER |
| AT-KC-011 | Indisponibilité : connexions échouent proprement, tokens non vérifiables rejetés | backend + frontend | à faire | KC-INFRA, KC-RESOURCE-SERVER, authentication |
| AT-KC-012 | Docker : KC + PostgreSQL redémarrent sans perte | infra | à faire (**Postgres absent — H2 volatile**) | KC-INFRA |
| AT-KC-013 | Aucun secret/mot de passe/token dans les journaux | toutes | à faire (revue + tests) | transverses |
| AT-KC-014 | Panne Security Service → opérations protégées refusées | backend | hors dépôt | KC-SECURITY-INTEROP |

## Notes de lecture

- Les exigences `AUR-015` à `AUR-017` dépendent des contrats OpenAPI (PRD §16) : tant que le contrat manque, le client est un stub marqué « contrat à confirmer » (protocole §8).
- `AUR-023` est transverse et permanente : aucun module ne peut la clôturer seul ; le backend reste l'autorité.
- Priorités issues du PRD §10/§11 ; « Should » = AUR-020, AUR-NFR-006.
