# Conventions backend proposées — ASPEN (À VALIDER)

> Statut : **propositions** au titre du prompt Keycloak (« si tu juges une convention nécessaire… propose-la… marquée À VALIDER, et ne l'applique qu'après mon accord »). Aucune n'est appliquée. Elles concernent les modules `KC-*` backend (Spring Boot) et infra, hors du périmètre des guides BP/SEC (frontend uniquement).

## CB-01 — Structure des services Spring Boot — À VALIDER
- Proposition : un dépôt par microservice (`aspen-identity`, `aspen-security`, `aspen-project-management`) + un dépôt/compose infra pour Keycloak et PostgreSQL.
- Alternative : monodépôt backend avec modules Maven/Gradle.

## CB-02 — Validation JWT — À VALIDER
- Proposition : Spring Security OAuth2 Resource Server, `issuer-uri` + JWKS avec cache ; audience via `JwtDecoder` custom ou `spring.security.oauth2.resourceserver.jwt.audiences` selon version ; jamais d'appel réseau KC par requête (KC-NF-002).
- Point d'attention : le choix dépend de OPEN-04 (audience commune vs par service).

## CB-03 — Client Admin Keycloak dans Identity Service — À VALIDER
- Proposition : client `aspen-identity-admin` (confidentiel, Client Credentials), secret via variables d'environnement/gestionnaire — jamais en clair ; permissions `realm-management` limitées aux opérations listées PRD-KC §8.3 ; opérations idempotentes (KC-F-011, KC-S-006).

## CB-04 — Journalisation — À VALIDER
- Proposition : logs structurés JSON, `X-Correlation-ID` propagé depuis le frontend, aucune donnée sensible/token/secret (KC-S-007, KC-NF-005) ; revue des champs à logger avant mise en prod.

## CB-05 — Tests backend — À VALIDER
- Proposition : tests d'intégration des 14 scénarios AT-KC côté backend (JWT invalide/expiré/mauvaise audience, compte non actif, fail closed Security, Admin API limitée) ; tests unitaires des workflows provisioning/réconciliation.

## CB-06 — Gestion des erreurs API — À VALIDER
- Proposition : codes RFC 7807 (Problem Details) ou format d'erreur commun aux 3 services, aligné sur le mapping déjà implémenté côté frontend (`ApiError` : 401/403/404/409/422/5xx) — à confirmer avec les contrats OpenAPI (Q-04).
