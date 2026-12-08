# REQUIREMENTS_INDEX — Exigences ASPEN frontend + intégration Keycloak

Index Phase 0 de `docs/PROMPT_INTEGRATION_KEYCLOACK.md`. Une ligne par exigence.

**Sources** :
- **PRD-A** = `docs/PRD_ASPEN_Integration_Template_Aurora_Frontend_v1_0.md` (IDs AUR-*, AUR-NFR-*)
- **PRD-KCF** = `docs/PRD_ASPEN_Integration_Keycloak_Frontend_v1_0.md` (IDs KCF-*)
- **BP-xx** = `docs/index/rules-dev.md` · **SEC-xx** = `docs/index/rules-security.md` (règles, pas des exigences — voir `RULES_CHECKLIST.md`)

> Écart de nommage : le prompt cite `PRD_ASPEN_Integration_Aurora_Frontend_v1_0.md`, `Bonnes_pratiques_developpement_frontend.md`, `Securite_cote_frontend.md` — les fichiers réels portent des noms différents (ci-dessus). Le PRD Keycloak *backend* (`PRD_ASPEN_Integration_Keycloak_v1_0.md`, exigences KC-F/KC-S/KC-NF) n'est plus présent dans `docs/` ; son périmètre est hors scope de ce prompt (frontend uniquement).

Priorités : Must / Should. Statut : TODO / EN COURS / DONE (partiel = implémenté mais non validé bout-en-bout).

## AUR — Exigences fonctionnelles (PRD-A §10)

| ID | Source | Résumé | Priorité | Module cible | Critère d'acceptation | Statut |
|---|---|---|---|---|---|---|
| AUR-001 | PRD-A §10 | Aurora Free MUI v1.0.0 = socle frontend unique ASPEN | Must | app/core | Une seule application frontend créée à partir du template | DONE |
| AUR-002 | PRD-A §10 | Frontend dans un dépôt indépendant des 3 microservices | Must | app/core | `aspen-frontend` se construit/déploie indépendamment | DONE |
| AUR-003 | PRD-A §10 | Domaines fonctionnels dans une application React unique | Must | app/core, tous domaines | Identity/Security/PM accessibles via la même navigation | EN COURS (routes `/app/*` + features en place, domaines = placeholders) |
| AUR-004 | PRD-A §10 | Réutiliser les composants/layouts Aurora avant d'en créer | Must | transverses | Inventaire de réutilisation établi | DONE (`docs/index/aurora-inventory.md`) |
| AUR-005 | PRD-A §10 | Remplacer l'identité Aurora par ASPEN | Must | branding, layouts | Logo/nom/favicons/titres/métadonnées = ASPEN | DONE (logo officiel ASPEN à fournir) |
| AUR-006 | PRD-A §10 | Thème MUI ASPEN, bleu nuit principal | Must | theme | Pages/composants utilisent les tokens ASPEN | DONE (palette navy ; validation marque restante) |
| AUR-007 | PRD-A §10 | Thème clair par défaut | Must | theme, settings | Première ouverture en clair sauf préférence | EN COURS (clair par défaut ; persistance à vérifier) |
| AUR-008 | PRD-A §10 | Thème sombre complet | Must | theme, tous écrans | Pages/menus/formulaires/tableaux/graphiques lisibles en sombre | TODO (`colorSchemes.dark: false`) |
| AUR-009 | PRD-A §10 | Bascule clair/sombre par l'utilisateur | Must | settings, theme | Changement sans rechargement + persistance définie | EN COURS (ThemeToggler existe ; persistance `aspen-mode` à valider) |
| AUR-010 | PRD-A §10 | Routes publiques/protégées centralisées | Must | routes | Non connecté → redirection Keycloak sur route protégée | DONE (`RequireAuth` + routes `/login`, `/auth/callback`, `/access-request`, `/app/*`) |
| AUR-011 | PRD-A §10 | Login = OIDC Authorization Code + PKCE | Must | authentication | Aucun mot de passe collecté par le frontend | DONE (`keycloak-js` S256, client public ; E2E à valider) |
| AUR-012 | PRD-A §10 | Vérifier l'état du compte ASPEN via Identity après login | Must | authentication, identity/profile | Compte non actif bloqué des espaces protégés | EN COURS (`fetchAccountStatus` stub « contrat à confirmer » ; garde `RequireAuth` OK ; contrat ID absent) |
| AUR-013 | PRD-A §10 | Google SSO via Keycloak (brokerage) | Must | authentication | Aucun flux Google direct ni secret Google dans le frontend | DONE par construction (dépend du realm KC) |
| AUR-014 | PRD-A §10 | Sign up Aurora → demande d'accès contrôlée | Must | authentication, identity/profile | Aucune activation automatique de compte | EN COURS (`/access-request` informatif ; soumission backend à définir) |
| AUR-015 | PRD-A §10 | Consommer Identity Service via son API | Must | identity/profile | Profil/compte proviennent du backend | EN COURS (client `services/identity` stub ; endpoints « contrat à confirmer ») |
| AUR-016 | PRD-A §10 | Consommer Security Service selon contrat permissions | Must | administration/access | Menus/actions selon droits connus | EN COURS (client `services/security` stub ; branchement UI phase 5) |
| AUR-017 | PRD-A §10 | Consommer Project Management pour les domaines métier | Must | projects, planning, resources, finance, execution, reporting | Écrans projets sans données démo en production | EN COURS (features + `ModulePlaceholder` ; OpenAPI absents) |
| AUR-018 | PRD-A §10 | Client HTTP commun : config, erreurs, auth API | Must | http-client | Appels conformes aux conventions communes | DONE (`src/services/http` : Bearer, correlation ID, timeout, ApiError, retry GET-only) |
| AUR-019 | PRD-A §10 | Données démo Aurora supprimées ou isolées en dev | Must | transverses | Aucune donnée fictive en production | EN COURS (routes/pages démo derrière `import.meta.env.DEV` ; `src/data/*` encore importé par ces pages) |
| AUR-020 | PRD-A §10 | Pages/composants inutilisés recensés avant suppression | Should | transverses | Aucun retrait ne casse une dépendance | EN COURS (inventaire fait ; retraits à faire module par module) |
| AUR-021 | PRD-A §10 | Écrans responsive et utilisables au clavier | Must | transverses, tous écrans | Parcours essentiels desktop/tablette/mobile | TODO (audit à faire) |
| AUR-022 | PRD-A §10 | États loading/empty/error/success/forbidden cohérents | Must | transverses | Chaque écran API gère ces états | EN COURS (`ModulePlaceholder` = état vide ; composants d'états à généraliser) |
| AUR-023 | PRD-A §10 | Routes/actions UI ≠ contrôles backend | Must | transverses | Appel API non autorisé rejeté même si UI manipulée | TODO (principe acté ; tests négatifs à écrire) |
| AUR-024 | PRD-A §10 | Appels API et événements d'interface testés | Must | transverses (tests) | Tests unitaires + intégration des parcours critiques | EN COURS (Vitest 18 cas + Playwright smoke ; couverture à étendre) |
| AUR-025 | PRD-A §10 | Build frontend reproductible et configurable par env | Must | app/core, build | Build prod sans secrets ni données locales | DONE (npm ci + lockfile + CI Node 22 ; build vérifié Node 26) |

## AUR-NFR — Exigences non fonctionnelles (PRD-A §11)

| ID | Source | Résumé | Priorité | Module cible | Critère d'acceptation | Statut |
|---|---|---|---|---|---|---|
| AUR-NFR-001 | PRD-A §11 | TypeScript/TSX pour les nouveaux développements | Must | transverses | Code nouveau typé ; exceptions documentées | DONE (strict + 0 erreur) |
| AUR-NFR-002 | PRD-A §11 | Dépendances maîtrisées et verrouillées | Must | app/core | Lockfile versionné ; MAJ contrôlées | DONE (npm, lockfile unique ; 7 vulnérabilités modérées dev-only restantes) |
| AUR-NFR-003 | PRD-A §11 | Aucun secret backend ni client OIDC confidentiel | Must | transverses | Inspection config + bundle sans secret | DONE (client public ; `.env` hors git ; `VITE_*` publiques) |
| AUR-NFR-004 | PRD-A §11 | Tokens non stockés dans localStorage | Must | authentication | Tests/revue confirment la politique | DONE (keycloak-js mémoire ; à revérifier en revue) |
| AUR-NFR-005 | PRD-A §11 | Erreurs sans divulgation d'informations sensibles | Must | http, erreurs | Messages utilisateurs ≠ détails techniques | EN COURS (`ApiError`/`NetworkError` ; revue exhaustive à faire) |
| AUR-NFR-006 | PRD-A §11 | Performances navigation/rendu surveillées | Should | transverses | Mesures build/perf établies | TODO (budgets non définis) |
| AUR-NFR-007 | PRD-A §11 | Composants communs réutilisables et documentés | Must | components/ui | Domaines utilisent le design system partagé | EN COURS (`ModulePlaceholder`, composants Aurora ; design system ASPEN à consolider) |
| AUR-NFR-008 | PRD-A §11 | Environnements local/test/prod configurables | Must | app/core | URLs/paramètres non codés en dur | DONE (`.env.example` complet ; realm local dockerisé) |
| AUR-NFR-009 | PRD-A §11 | Compatible navigateurs modernes ciblés | Must | transverses | Matrice navigateurs + tests confirmés | TODO (matrice à définir — cf. OPEN_QUESTIONS) |
| AUR-NFR-010 | PRD-A §11 | Accessibilité et responsive vérifiés parcours essentiels | Must | transverses | Checklist de validation documentée | TODO |

## KCF — Exigences OIDC frontend Keycloak (PRD-KCF §6)

| ID | Source | Résumé | Priorité | Module cible | Critère d'acceptation (§9) | Statut |
|---|---|---|---|---|---|---|
| KCF-001 | PRD-KCF §6 | OIDC Authorization Code Flow + PKCE S256 | Must | oidc-client, auth-context | « Connexion Authorization Code + PKCE réussie » | DONE (`keycloak-js` `pkceMethod:'S256'` ; E2E realm local à exécuter) |
| KCF-002 | PRD-KCF §6 | Redirection Keycloak ; aucun mot de passe vers Identity | Must | login-page, oidc-client | Couvert par KCF-001 + absence formulaire | DONE (`LoginForm` = bouton déclencheur) |
| KCF-003 | PRD-KCF §6 | Realm `aspen` sauf config documentée | Must | config-env | Realm = `aspen` | DONE (`parseIssuer` + `VITE_OIDC_REALM` documenté ; realm local existe) |
| KCF-004 | PRD-KCF §6 | Client SPA public sans secret | Must | config-env, oidc-client | « Absence de secret dans le bundle » | DONE (client public ; audit bundle à faire en CI) |
| KCF-005 | PRD-KCF §6 | Allowlist redirect/post-logout/web origins | Must | config-env, keycloak-realm | « Redirections non autorisées refusées » | EN COURS (`localhost:5005` en local ; allowlist multi-env à définir — OPEN) |
| KCF-006 | PRD-KCF §6 | Protections state, PKCE, nonce ; rejet retours invalides | Must | oidc-client, callback-page | « State incorrect et callback invalide rejetés » | EN COURS (keycloak-js gère state/nonce ; tests de rejet à écrire) |
| KCF-007 | PRD-KCF §6 | Callback, refus, expiration, erreurs avec état UI explicite | Must | callback-page, error-states | États UI explicites | EN COURS (`AuthCallback` basique ; états erreur fins à compléter) |
| KCF-008 | PRD-KCF §6 | Tokens en mémoire ; pas de localStorage | Must | token-storage, auth-context | « Pas de token localStorage par défaut » | DONE (mémoire keycloak-js) |
| KCF-009 | PRD-KCF §6 | Access token Keycloak en Bearer sur appels API | Must | http-client | « Appels API avec Bearer token Keycloak » | DONE (`setAccessTokenProvider` + `getAccessToken` ; test client HTTP OK) |
| KCF-010 | PRD-KCF §6 | Profil + statut ASPEN via Identity Service | Must | identity-client, auth-context | Récupération profil/statut | EN COURS (stub `getMyProfile`/`fetchAccountStatus` ; contrat ID absent — Q-04) |
| KCF-011 | PRD-KCF §6 | Logout OIDC + nettoyage état frontend | Must | logout, auth-context | « Logout termine session OIDC + nettoie état » | EN COURS (`logout()` branché ; test E2E à faire) |
| KCF-012 | PRD-KCF §6 | Jamais de token Google vers les APIs ASPEN | Must | oidc-client, http-client | Google SSO → token realm ASPEN | DONE par construction (seul le token Keycloak est joint) |
| KCF-013 | PRD-KCF §6 | Sign up → demande d'accès soumise à approbation | Must | access-request-page, identity-client | Pas d'activation directe | EN COURS (page `/access-request` ; soumission à implémenter avec contrat ID) |
| KCF-014 | PRD-KCF §6 | Guards frontend = UX uniquement | Must | auth-guards, routes | API reste protégée côté serveur | DONE (documentation + `RequireAuth` = UX ; tests négatifs backend hors scope) |

## Critères d'acceptation PRD-KCF §9 (rappel)

Connexion AuthCode+PKCE · rejet state/callback invalide · pas de secret bundle ni token localStorage · Bearer sur appels API · compte non actif bloqué backend · Google SSO → token realm ASPEN · logout OIDC + état nettoyé · redirections non autorisées refusées.

## Notes

- `AUR-012`/`KCF-010`/`AUR-015` dépendent du contrat Identity Service (absent — « contrat à confirmer ») ; `AUR-017` dépend des OpenAPI PM ; `AUR-016` du contrat Security.
- `KCF-003` : le realm local dockerisé (`keycloak/aspen-realm.json`) est un environnement de dev — la config par environnement reste à documenter (OPEN_QUESTIONS).
