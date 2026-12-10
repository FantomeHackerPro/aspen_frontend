

## ASPEN — DOCUMENT DE SPÉCIFICATION FONCTIONNELLE
Document de travail — à valider avec les contrats d’API et les environnements
## ASPEN
## INTÉGRATION DU BACKEND AU FRONTEND
Contrats REST/JSON, authentification, autorisation et parcours métier React/Aurora
PRD-ASPEN-FE-BE-001 | Version 1.0 | 10 décembre 2026

## ASPEN — DOCUMENT DE SPÉCIFICATION FONCTIONNELLE
Document de travail — à valider avec les contrats d’API et les environnements
- Objet et méthode
Ce PRD définit le raccordement du frontend React/Aurora livré dans aspen-frontend aux trois API ASPEN :
Identity Service, Security Service et Project Management Service. Il est fondé sur l’inspection des archives
aspen-frontend.zip, identity-service(2).zip, securirty-service(1).zip et project-management-service(1).zip.
Les dépôts contiennent déjà des clients HTTP séparés, un fournisseur de token, des providers
d’authentification, des modules métier et des intégrations interservices. Le travail attendu est donc
principalement la finalisation et l’alignement des contrats, la configuration par environnement, le
raccordement des écrans et les tests de bout en bout — pas la réécriture des applications.
Les chemins d’API indiqués comme TODO dans le frontend sont des contrats provisoires : ils ne sont pas
déclarés comme endpoints validés.
- État constaté dans les sources
Frontend : React 19, TypeScript 5.9, Vite 7, React Router 7, MUI 7, Emotion, Sass et keycloak-js 26.2.5.
Frontend : clients distincts src/services/identity/client.ts, security/client.ts et project-management/client.ts ;
client HTTP commun avec Bearer token, X-Correlation-ID, timeout et retries limités aux GET.
Frontend : AuthProvider initialise keycloak-js en check-sso, PKCE S256, silent SSO et expose login,
loginWithIdp, logout et getAccessToken.
Frontend : les chemins /account/status, /me/profile, /access-requests et /me/permissions sont explicitement
annotés TODO/contrat à confirmer.
Identity : API REST versionnée /api/v1, OpenAPI, JWT Resource Server, CORS par configuration, client
SecurityDecisionService et intégration Keycloak Admin API.
Project Management : modules organisations, projets, WBS, planification, ressources, finance, exécution et
reporting ; clients REST Identity/Security ; modes stub et réel configurables.
Security : API de décision d’autorisation, rôles/permissions et audit ; configuration JWT présente et
composants de conversion des claims.
- Objectifs et périmètre
Permettre au frontend d’appeler les trois API par HTTPS/REST/JSON avec un contrat cohérent.
Centraliser la gestion des tokens et des erreurs dans le client HTTP partagé.
Relier les écrans React aux endpoints réellement exposés par les OpenAPI des services.
Assurer que l’identité affichée, le statut du compte et les droits affichés sont issus des services backend,
sans faire du frontend une autorité de sécurité.
Rendre les URLs, délais et options de configuration propres à chaque environnement.
- Architecture cible et flux
Le navigateur communique directement avec les trois API via des clients HTTP dédiés. Chaque requête
protégée porte Authorization: Bearer <access_token> et un identifiant de corrélation. Les API valident le JWT et
appliquent leurs contrôles locaux. Project Management et Identity peuvent ensuite appeler Security selon leurs
contrats backend ; le frontend ne doit pas appeler Security pour remplacer une décision serveur.
Composant frontendAPI cibleResponsabilité d’intégration
identityClientIdentity Service
Profil courant, statut du compte,

## ASPEN — DOCUMENT DE SPÉCIFICATION FONCTIONNELLE
Document de travail — à valider avec les contrats d’API et les environnements
identité, contacts, sessions,
préférences, répertoire et fichiers
selon endpoints publiés.
securityClientSecurity Service
Consultation des droits effectifs si
un endpoint utilisateur est
officiellement exposé ; les
décisions d’autorisation des
opérations restent côté backend.
projectManagementClientProject Management Service
Organisations, invitations,
membres, projets, WBS,
planification, ressources, finance,
exécution, reporting et exports.
- Exigences fonctionnelles
IDPrioritéExigence
FE-BE-001Must
Configurer une URL de base
indépendante pour Identity,
Security et Project Management
via
## VITE_IDENTITY_API_BASE_URL,
VITE_SECURITY_API_BASE_URL et
## VITE_PROJECT_API_BASE_URL.
FE-BE-002Must
Utiliser les clients HTTP déjà
présents et éviter les appels fetch
ad hoc dans les pages métier.
FE-BE-003Must
Joindre le Bearer token courant
fourni par le mécanisme
d’authentification centralisé.
FE-BE-004Must
Transmettre un X-Correlation-ID
cohérent pour faciliter le suivi des
requêtes entre services.
FE-BE-005Must
Respecter les contrats OpenAPI
publiés par chaque backend ;
aucun endpoint TODO ne peut
être considéré comme validé sans
confirmation.
FE-BE-006Must
Mapper les réponses backend vers
des types TypeScript explicites,
notamment les enums de statut.
FE-BE-007Must
Gérer uniformément les réponses
400, 401, 403, 404, 409, 422, 429 et
## 5xx.
FE-BE-008Must
En cas de 401, déclencher une
seule stratégie de renouvellement
ou de reconnexion et éviter les

## ASPEN — DOCUMENT DE SPÉCIFICATION FONCTIONNELLE
Document de travail — à valider avec les contrats d’API et les environnements
boucles de redirection.
FE-BE-009Must
Ne réessayer automatiquement
que les requêtes idempotentes
autorisées ; ne pas rejouer
POST/PATCH/DELETE par défaut.
FE-BE-010Must
Afficher les refus 403 sans tenter
de contourner les permissions
côté interface.
FE-BE-011Must
Afficher les états chargement,
vide, succès, erreur et
indisponibilité pour chaque écran
connecté.
FE-BE-012Must
Utiliser les données de pagination,
tri et filtres selon les contrats
backend au lieu de supposer un
format.
FE-BE-013Must
Ne jamais accéder directement
aux bases de données depuis le
frontend.
FE-BE-014Must
Ne jamais embarquer de secret
serveur dans les variables VITE_
ou le bundle.
FE-BE-015Must
Tester les parcours métier
principaux en intégration et E2E.
- Contrats et raccordement par domaine
Identité : remplacer les endpoints provisoires du client Identity par les chemins confirmés dans son
OpenAPI. Vérifier particulièrement le profil courant, le statut du compte, les demandes d’accès et les
sessions.
Security : vérifier si le endpoint de consultation des permissions personnelles existe. Ne pas exposer au
navigateur les appels techniques de décision interne /authorize si ce n’est pas un endpoint utilisateur
prévu.
Project Management : établir un inventaire écran    endpoint    méthode    DTO    permission    erreurs à →→→→→
partir des contrôleurs REST réels. Le client est déjà présent mais ses fonctions métier doivent être
complétées.
Les contrats d’erreur doivent conserver les codes fonctionnels backend et le traceId/correlationId ; les
messages techniques internes ne doivent pas être exposés.
- Décision de cohérence d’authentification à traiter
Constat important : le frontend contient à la fois un parcours OIDC via keycloak-js et un parcours classique
Direct Access Grants (auth/password-grant et loginWithPassword). Le fichier .env.example contient également
un commentaire indiquant Direct Access Grants, tandis que les décisions d’architecture ASPEN précédemment
retenues privilégiaient Authorization Code + PKCE et une redirection vers Keycloak. Ce PRD exige un arbitrage

## ASPEN — DOCUMENT DE SPÉCIFICATION FONCTIONNELLE
Document de travail — à valider avec les contrats d’API et les environnements
explicite avant mise en production : soit conserver temporairement les deux parcours avec validation de
sécurité, soit retirer le password grant et standardiser le SSO OIDC. Le frontend ne doit pas laisser deux
parcours contradictoires actifs par défaut.
Autre constat : AuthProvider expose des rôles realm_access et un identifiant sub. Ces valeurs peuvent servir à
l’affichage ou au diagnostic, mais ne doivent pas être utilisées comme autorité pour accorder une action
métier. L’identifiant métier ASPEN doit être résolu conformément au contrat Identity.
- Sécurité, CORS et résilience
Chaque backend doit autoriser explicitement l’origine du frontend pour l’environnement concerné ; pas de
wildcard avec credentials.
Le frontend ne stocke pas de secret client ; les tokens ne doivent pas être écrits dans localStorage par
défaut.
Le client HTTP doit éviter de journaliser Authorization, tokens, données personnelles ou corps sensibles.
Une panne d’API doit produire un état d’interface explicite ; les opérations critiques ne doivent pas être
présentées comme réussies avant confirmation backend.
Les appels mutateurs ne sont pas rejoués automatiquement sans clé d’idempotence et contrat explicite.
- Tests et critères d’acceptation
Tests unitaires des trois clients, du client HTTP et du mapping des DTO.
Tests avec serveur simulé pour Bearer token, correlation ID, erreurs HTTP, timeout et retries GET
uniquement.
Tests E2E : profil utilisateur, création/consultation d’organisation et projet, navigation planning/ressources,
refus d’accès, session expirée.
Chaque écran fonctionnel est relié à un endpoint documenté ; aucun chemin TODO ne subsiste sans ticket
et statut explicite.
Le frontend build, typecheck, lint, tests unitaires et Playwright passent.
Les trois API acceptent les requêtes authentifiées et renvoient les statuts attendus ; les CORS sont validés
depuis l’origine frontend.
- Livrables et points ouverts
Matrice de traçabilité écran–API–DTO–permission–test.
Contrats OpenAPI consolidés et versionnés pour les trois services.
Configuration locale/test/production des trois base URLs et origines CORS.
Arbitrage OIDC seul versus OIDC + Direct Access Grants.
Confirmation des endpoints frontend provisoires /account/status, /me/profile, /access-requests et
## /me/permissions.
Politique de renouvellement de token, logout et traitement des 401 à harmoniser avec keycloak-js.
Définition de la convention de pagination et de format d’erreur commune.