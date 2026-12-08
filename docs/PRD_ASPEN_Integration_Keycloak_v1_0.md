ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

**ASPEN** 

# **PRODUCT REQUIREMENTS DOCUMENT** 

## **Intégration de Keycloak dans l’écosystème ASPEN** 

#### **Version 1.0 — Document de référence fonctionnel et technique** 

Statut : base de travail à valider avant implémentation Date : 7 décembre 2026 

ASPEN — Intégration de Keycloak | Version 1.0 | 1 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

## **Historique et contrôle du document** 

|**Champ**|**Valeur**|
|---|---|
|Produit|ASPEN — plateforme web de gestion et simulation de<br>projets|
|Document|PRD — Intégration de Keycloak|
|Version|1.0|
|Périmètre|Authentification, fédération d’identité, tokens, intégration<br>backend,sessions et déploiement|
|Public cible|Équipe backend,frontend,architecture et DevOps|
|Statut|Base de travail à valider|



## **1. Résumé exécutif** 

Ce document définit les exigences fonctionnelles, techniques, de sécurité et d’exploitation nécessaires à l’intégration de Keycloak dans ASPEN. Keycloak fournit l’authentification centralisée et la gestion des sessions. Il émet les jetons OIDC/JWT consommés par le frontend et les API. Il ne remplace ni Identity Service ni Security Service. 

Keycloak est un serveur d’identité indépendant, extérieur aux trois microservices métier. Il sera déployé dans un conteneur Docker et utilisera une base PostgreSQL dédiée. Le frontend React/Aurora reste une application indépendante des applications Spring Boot. 

## **2. Contexte et architecture cible** 

|**Composant**|**Responsabilités**|
|---|---|
|Frontend ASPEN (React/Aurora)|Initie le parcours OIDC, traite le retour d’authentification,<br>présente l’interface et appelle les API avec Bearer token.|
|Keycloak|Authentification, sessions, mots de passe, récupération<br>de compte, vérification e-mail, MFA si activée, fédération<br>Google et émission des tokens.|
|Identity Service|Identité et profil ASPEN, statut du compte, demandes<br>d’accès, provisioning/synchronisation Keycloak et<br>opérations administratives autorisées.|
|Security Service|Rôles, permissions, politiques et décisions d’autorisation<br>ALLOW/DENY.|
|Project Management Service|Organisations, projets, activités, ressources, finances,<br>exécution et reporting.|
|PostgreSQL Keycloak|Base dédiée aux données Keycloak, distincte des bases<br>ASPEN.|



Les bases identity_db, security_db, project_db et la base Keycloak sont indépendantes. Aucun microservice ASPEN ne doit accéder directement à la base Keycloak. 

## **3. Objectifs** 

- Centraliser l’authentification des utilisateurs ASPEN dans Keycloak. 

- Utiliser OpenID Connect Authorization Code Flow avec PKCE S256 pour le frontend React. 

- Émettre des JWT vérifiables localement par les trois microservices. 

- Intégrer Google comme fournisseur d’identité via Identity Brokering dans Keycloak. 

- Permettre à Identity Service d’administrer les comptes Keycloak avec des privilèges minimaux. 

- Empêcher l’accès ASPEN aux comptes non actifs, même si Keycloak les a authentifiés. 

ASPEN — Intégration de Keycloak | Version 1.0 | 2 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

- Permettre la gestion des sessions et la traçabilité des événements. 

- Déployer Keycloak de manière reproductible avec Docker et PostgreSQL. 

## **4. Hors périmètre** 

- Développer un fournisseur d’identité ASPEN propriétaire. 

- Stocker ou vérifier les mots de passe dans Identity Service ou dans les bases ASPEN. 

- Faire de Keycloak le moteur principal des permissions métier détaillées. 

- Accepter directement des tokens Google sur les API ASPEN. 

- Implémenter le moteur de simulation ou les fonctionnalités métier des projets. 

- Fixer ici une architecture de production Kubernetes ou multi-région non encore arbitrée. 

## **5. Décisions d’architecture retenues** 

|**ID**|**Décision**|**Conséquence**|
|---|---|---|
|DEC-KC-001|Keycloak indépendant|Composant d’infrastructure externe<br>aux trois microservices.|
|DEC-KC-002|Conteneur Docker|Cycle de vie et configuration<br>indépendants.|
|DEC-KC-003|PostgreSQL dédié|Aucune base partagée avec les<br>microservices.|
|DEC-KC-004|Realm aspen|Espace isolé de configuration<br>ASPEN.|
|DEC-KC-005|OIDC + PKCE S256|Authorization Code Flow ; aucun<br>secret dans le navigateur.|
|DEC-KC-006|Validation JWT locale|Chaque API valide signature, issuer,<br>audience et expiration.|
|DEC-KC-007|Admin REST API|Identity Service utilise un client<br>technique àprivilèges minimaux.|
|DEC-KC-008|Responsabilités séparées|Keycloak authentifie ; Identity gère le<br>compte;Securityautorise.|
|DEC-KC-009|Google via Keycloak|Seuls les tokens émis par Keycloak<br>sont acceptéspar les API.|



## **6. Parcours fonctionnels** 

### **6.1 Connexion standard** 

1. L’utilisateur ouvre le frontend ASPEN et choisit de se connecter. 

2. Le frontend génère state, nonce et les paramètres PKCE, puis redirige le navigateur vers Keycloak. 

3. Keycloak affiche la page de connexion personnalisée du realm aspen et authentifie l’utilisateur. 

4. Keycloak redirige vers l’URI autorisée du frontend avec un code d’autorisation. 

5. Le client OIDC échange le code contre les tokens en utilisant PKCE. 

6. Le frontend récupère auprès d’Identity Service le profil et le statut du compte ASPEN. 

7. L’accès applicatif n’est accordé que si le compte ASPEN est dans un état autorisant l’accès. 

Le frontend ne transmet jamais le mot de passe à Identity Service et ne contient aucun client secret. La conservation des tokens doit privilégier la mémoire ; toute autre stratégie doit être justifiée par une analyse de sécurité. 

ASPEN — Intégration de Keycloak | Version 1.0 | 3 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

### **6.2 Déconnexion** 

La déconnexion termine la session Keycloak via le mécanisme OIDC de logout, puis efface l’état d’authentification local du frontend. Les URI post-logout sont explicitement autorisées. La révocation immédiate de tous les access tokens n’est pas présumée : les règles de durée de vie et de révocation doivent être définies. 

### **6.3 Connexion Google** 

- Google est configuré comme Identity Provider OIDC dans le realm aspen. 

- Keycloak réalise le courtage d’identité avec Google puis émet ses propres tokens ASPEN. 

- Les API n’acceptent jamais directement les tokens Google. 

- La liaison d’un compte Google à un compte ASPEN existant exige une procédure sécurisée ; l’égalité des adresses e-mail ne suffit pas. 

- Un nouvel utilisateur peut initier une demande d’accès via Google, mais aucun accès actif n’est accordé avant approbation et provisioning contrôlé. 

### **6.4 Comptes ASPEN non actifs** 

Une authentification Keycloak réussie ne suffit pas à autoriser l’accès à ASPEN. Identity Service demeure la source de vérité pour le statut applicatif du compte. Les comptes en attente, suspendus, désactivés ou rejetés sont bloqués des fonctionnalités protégées. Le contrôle doit être appliqué côté backend, et non uniquement dans React. 

### **6.5 Gestion des sessions** 

Keycloak est la source de vérité des sessions actives. Identity Service peut conserver une projection locale des événements et de l’historique ; cette projection ne constitue pas un gestionnaire parallèle de sessions. Une indisponibilité de Keycloak ne doit pas être interprétée comme une confirmation d’expiration ou de révocation. 

## **7. Exigences fonctionnelles** 

|**ID**|**Fonction**|**Exigence**|**Priorité**|
|---|---|---|---|
|KC-F-001|Realm ASPEN|Un realm nommé aspen<br>isole les utilisateurs, clients,<br>fournisseurs d’identité et<br>flux ASPEN.|Must|
|KC-F-002|Client frontend|Un client OIDC public<br>dédié à React est configuré<br>sans secret dans le<br>navigateur.|Must|
|KC-F-003|Flux OIDC|Le frontend utilise<br>Authorization Code Flow<br>avec PKCE S256.|Must|
|KC-F-004|Pages personnalisées|Les pages Keycloak sont<br>adaptées à l’identité<br>visuelle ASPEN sans<br>supprimer les protections<br>natives.|Must|
|KC-F-005|Émission JWT|Keycloak émet des tokens<br>signés contenant les claims<br>nécessaires aux API.|Must|
|KC-F-006|JWKS|Les clés publiques sont<br>exposées via les<br>métadonnées OIDC/JWKS.|Must|
|KC-F-007|Validation API|Chaque service valide<br>localement signature,<br>issuer, audience et<br>expiration.|Must|



ASPEN — Intégration de Keycloak | Version 1.0 | 4 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

|KC-F-008|Profil ASPEN|Le frontend récupère profil<br>et statut auprès d’Identity<br>Service.|Must|
|---|---|---|---|
|KC-F-009|Blocage|Un compte ASPEN non<br>actif ne peut accéder aux<br>fonctionsprotégées.|Must|
|KC-F-010|Admin API|Identity Service exécute les<br>opérations Keycloak<br>autorisées via Admin REST<br>API.|Must|
|KC-F-011|Client technique|L’administration utilise<br>Client Credentials et des<br>permissions minimales.|Must|
|KC-F-012|Google IdP|Keycloak permet la<br>connexion Google via<br>IdentityBrokeringOIDC.|Must|
|KC-F-013|Liaison sécurisée|La liaison Google ne<br>repose pas uniquement sur<br>l’adresse e-mail.|Must|
|KC-F-014|Demande d’accès|Les nouveaux utilisateurs<br>Google passent par<br>approbation et<br>provisioning.|Must|
|KC-F-015|Logout|Le frontend termine la<br>session OIDC et nettoie<br>son état local.|Must|
|KC-F-016|Événements|Les événements utiles aux<br>sessions et à l’audit sont<br>collectables de manière<br>sécurisée et dédupliquée.|Should|
|KC-F-017|Réconciliation|Identity Service peut<br>réconcilier les données<br>nécessaires sans devenir<br>source de vérité des<br>sessions.|Should|
|KC-F-018|MFA|L’architecture permet<br>l’activation ultérieure de<br>MFA.|Should|
|KC-F-019|Récupération|Vérification e-mail et<br>récupération de mot de<br>passe sont gérées par<br>Keycloak.|Must|
|||Les rôles/scopes<br>techniques sont||
|KC-F-020|Rôles techniques|documentés sans<br>dupliquer les permissions<br>métier.|Must|



## **8. Contrats et communications** 

### **8.1 Frontend → Keycloak** 

|**Élément**|**Exigence**|
|---|---|
|OIDC Discovery|Le frontend utilise les métadonnées du realm aspen.|
|Authorization endpoint|Redirection du navigateur vers Keycloak.|
|Token endpoint|Échange du code d’autorisation avec PKCE.|



ASPEN — Intégration de Keycloak | Version 1.0 | 5 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

|End-session endpoint|Déconnexion OIDC avec URI de retour autorisée.|
|---|---|
|Redirect URIs|Liste explicite et limitée aux URL frontend de chaque<br>environnement.|
|CORS / Web origins|Origines autorisées explicitement ; aucune ouverture<br>générique enproduction.|



### **8.2 Microservices → Keycloak : validation JWT** 

Les microservices utilisent issuer-uri/discovery et les clés JWKS pour valider localement les tokens. Le cache des clés et leur rotation doivent être gérés par les bibliothèques de sécurité retenues. Une requête métier ordinaire ne doit pas provoquer un appel de validation distant à Keycloak. 

### **8.3 Identity Service → Keycloak Admin REST API** 

Identity Service utilise un client confidentiel dédié, authentifié par Client Credentials. Les secrets sont injectés depuis une configuration sécurisée et ne sont jamais versionnés. Les permissions sont limitées aux opérations nécessaires : gestion ciblée des utilisateurs, consultation d’informations requises et opérations de session explicitement approuvées. 

|**Opération**|**Règle**|
|---|---|
|Provisionner|Workflow Identity ; idempotence ; gestion des échecs<br>partiels et réconciliation.|
|Désactiver / réactiver|Synchroniser l’état selon une règle documentée ;<br>distinguer désactivation d’authentification et suspension<br>métier.|
|Attributs|Ne synchroniser que les attributs nécessaires et définir la<br>source de vérité.|
|Liaison IdP|Processus sécurisé, explicite et traçable ; pas de liaison<br>sur la seule adresse e-mail.|
|Sessions|Utiliser uniquement les opérations permises par les droits<br>techniques.|



### **8.4 Appels d’autorisation** 

Identity Service et Project Management Service communiquent avec Security Service via REST/JSON pour les décisions d’autorisation. Project Management valide d’abord localement le JWT. Si Security Service est indisponible ou renvoie une réponse non fiable, l’opération protégée échoue en mode fail closed. 

## **9. Modèle de token et claims** 

Le contrat final des claims est à valider avant implémentation. Les API doivent au minimum vérifier : 

- iss : issuer correspondant au realm aspen. 

- sub : identifiant stable de l’utilisateur Keycloak. 

- aud : audience correspondant à l’API cible ou à la stratégie d’audience documentée. 

- exp et éventuellement nbf : validité temporelle. 

- iat : date d’émission. 

- azp : client autorisé lorsque pertinent. 

- jti : identifiant de token lorsque disponible et utile. 

- Rôles/scopes techniques uniquement si leur usage est défini ; les permissions métier détaillées restent dans Security Service. 

La correspondance entre sub et user_identity.id doit être définie, persistée et non ambiguë. L’e-mail n’est pas un identifiant primaire de liaison. 

ASPEN — Intégration de Keycloak | Version 1.0 | 6 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

## **10. Déploiement et exploitation Docker** 

### **10.1 Architecture cible** 

|**Élément**|**Exigence**|
|---|---|
|keycloak|Conteneur Keycloak avec version épinglée et<br>configuration externalisée.|
|keycloak-db|PostgreSQL dédié, volume persistant et sauvegardes<br>testées.|
|Réseau Docker|Réseau privé entre Keycloak et sa base ; ports<br>strictement nécessaires.|
|Realm|Configuration provisionnable de manière reproductible ;<br>secrets exclus des exports versionnés.|
|Health checks|Contrôles de santé et readiness pour Keycloak et<br>PostgreSQL.|
|TLS|HTTPS obligatoire hors environnement local ; proxy<br>inverse et terminaison TLS à définir.|
|Persistance|Données et sauvegardes indépendantes du cycle de vie<br>du conteneur.|
|Secrets|Aucun secret en clair dans Git ; injection par variables<br>sécurisées ougestionnaire de secrets.|



### **10.2 Environnements** 

|**Environnement**|**Principes**|
|---|---|
|Local|Docker Compose, realm de test, comptes fictifs ; HTTP<br>uniquement si strictement local.|
|Test / intégration|Configuration isolée, base non productive et<br>clients/secrets dédiés.|
|Préproduction|Configuration proche production, HTTPS et tests de<br>charge/reprise.|
|Production|HTTPS, secrets sécurisés, sauvegardes, supervision,<br>contrôle réseau etplan de restauration.|



## **11. Exigences de sécurité** 

|**ID**|**Exigence**|
|---|---|
|KC-S-001|Authorization Code Flow avec PKCE S256 pour le client<br>navigateur.|
|KC-S-002|Aucun client secret dans le frontend.|
|KC-S-003|Redirect URIs, post-logout URIs et web origins<br>strictement autorisés.|
|KC-S-004|Validation signature, issuer, audience et expiration dans<br>chaque API.|
|KC-S-005|Aucun token Google accepté directement par les API<br>ASPEN.|
|KC-S-006|Secrets Admin APIprotégés; privilèges minimaux.|
|KC-S-007|Aucun mot de passe, code d’autorisation, token ou secret<br>dans les logs.|
|KC-S-008|HTTPS hors développement local et protection des<br>échanges interservices.|
|KC-S-009|Contrôles OIDC state, nonce et PKCE contre les attaques<br>de substitution/rejeu.|
|KC-S-010|Minimisation des données personnelles dans claims et<br>journaux.|



ASPEN — Intégration de Keycloak | Version 1.0 | 7 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

|KC-S-011|Fail closed lorsque le contrôle d’autorisation obligatoire<br>est indisponible.|
|---|---|
|KC-S-012|Rotation des clés et secrets documentée.|
||Données de session (IP, User-Agent) accessibles aux|
|KC-S-013|seules personnes habilitées et conservées pour une<br>durée définie.|



## **12. Exigences non fonctionnelles** 

|**ID**|**Domaine**|**Exigence**|
|---|---|---|
|KC-NF-001|Disponibilité|Contrôles de santé et procédure de<br>redémarrage/restauration.|
|KC-NF-002|Performance|Validation JWT locale ; pas d’appel<br>réseau à Keycloak à chaque requête.|
|KC-NF-003|Scalabilité|Ressources Keycloak et<br>microservices évolutives<br>indépendamment.|
|KC-NF-004|Maintenabilité|Versions et configuration<br>documentées et reproductibles.|
|KC-NF-005|Observabilité|Logs structurés, métriques et<br>corrélation sans exposition de<br>secrets.|
|KC-NF-006|Résilience|Une panne Keycloak bloque les<br>nouvelles authentifications sans<br>corrompre les données métier.|
|KC-NF-007|Confidentialité|Données personnelles minimisées,<br>protégées et conservées selon des<br>durées définies.|
|KC-NF-008|Compatibilité|Versions Keycloak, Java/Spring<br>Security et bibliothèques OIDC/JWT<br>compatibles et épinglées.|



## **13. Gestion des erreurs** 

|**Situation**|**Comportement attendu**|
|---|---|
|Keycloak indisponible à la connexion|Message de service temporairement indisponible ; pas de<br>mécanisme local de secours nonprévu.|
|JWKS inaccessible|Utiliser les clés valides en cache si possible ; rejeter une<br>signature non vérifiable.|
|JWT invalide/expiré|Réponse 401 ; renouvellement ou reconnexion selon la<br>stratégie retenue.|
|Compte ASPEN non actif|Refus d’accès sans divulgation d’informations sensibles.|
|Admin API indisponible|Signaler l’échec ; reprise contrôlée et idempotente si<br>nécessaire.|
|SecurityService indisponible|Refus des opérationsprotégées nécessitant sa décision.|
|Google IdP indisponible<br>|Échec propre du parcours Google ; connexion classique<br>possible si configurée.|
|Événement dupliqué|Traitement idempotent et déduplication.|



ASPEN — Intégration de Keycloak | Version 1.0 | 8 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

## **14. Audit et traçabilité** 

- Tracer les opérations administratives sensibles : provisionnement, désactivation, liaison d’identité externe et opérations sur les sessions. 

- Associer les événements à un identifiant de corrélation et à l’acteur lorsque connu. 

- Ne jamais inclure les secrets, mots de passe ou tokens complets dans les logs. 

- Distinguer événements Keycloak, événements métier Identity et décisions Security. 

- Définir collecte, déduplication, reprise et durée de conservation des événements. 

## **15. Tests et critères d’acceptation** 

|**ID**|**Scénario**|**Critère**|
|---|---|---|
|AT-KC-001|Connexion OIDC|Un utilisateur ASPEN actif se<br>connecte via Authorization Code +<br>PKCE.|
|AT-KC-002|Protection API|Token valide accepté ; token invalide,<br>expiré ou mauvaise audience rejeté.<br>|
|AT-KC-003|Secret frontend|Aucun client secret dans les artefacts<br>React.|
|AT-KC-004|Statut ASPEN|Un utilisateur Keycloak non actif dans<br>ASPEN ne peut accéder aux<br>fonctionsprotégées.|
|AT-KC-005|Admin API|Identity provisionne/désactive un<br>compte avec le client limité ; accès<br>non autorisé refusé.|
|AT-KC-006|Google SSO|Google revient via Keycloak et le<br>token final est émis par le realm<br>ASPEN.|
|AT-KC-007|Liaison Google|Pas de liaison automatique sur la<br>seule égalité d’e-mail.|
|AT-KC-008|Demande d’accès|Un nouvel utilisateur Google reste<br>sans accès actif avant<br>approbation/provisioning.|
|AT-KC-009|Logout|La session OIDC est terminée selon<br>le flux prévu et l’état frontend<br>nettoyé.|
|AT-KC-010|Rotation JWKS|Les services acceptent les tokens<br>signés avec une nouvelle clépubliée.|
|AT-KC-011|Indisponibilité|Les nouvelles connexions échouent<br>proprement et les tokens non<br>vérifiables sont rejetés.|
|AT-KC-012|Docker|Keycloak et PostgreSQL redémarrent<br>sansperte des donnéespersistées.|
|AT-KC-013|Logs|Aucun secret, mot de passe ou token<br>complet dans lesjournaux.|
|||Une panne Security Service ne|
|AT-KC-014|Fail closed|permet pas l’exécution d’une<br>opérationprotégée.|



## **16. Livrables attendus** 

- Configuration du realm aspen et documentation de ses paramètres. 

- Client OIDC public aspen-frontend. 

- Client technique Identity Service et permissions minimales. 

ASPEN — Intégration de Keycloak | Version 1.0 | 9 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

- Configuration Google Identity Provider et procédure de liaison sécurisée. 

- Conteneurisation Docker et Docker Compose pour l’environnement local. 

- PostgreSQL dédiée, persistance et procédure de sauvegarde/restauration. 

- Intégration OIDC dans le frontend React/Aurora. 

- Configuration JWT/JWKS dans les trois microservices Spring Boot. 

- Client Admin REST API dans Identity Service. 

- Contrats d’intégration, variables d’environnement et procédures d’exploitation. 

- Tests unitaires, d’intégration et de sécurité associés aux critères d’acceptation. 

## **17. Dépendances et prérequis** 

|**Dépendance**|**Point à confirmer**|
|---|---|
|Version Keycloak|Choisir une version stable, l’épingler et documenter les<br>mises à niveau.|
|PostgreSQL|Définir version,volume,sauvegardes et accès réseau.|
|Frontend OIDC|Confirmer la bibliothèque OIDC et son intégration<br>Aurora/React.|
|Spring Security|Confirmer les versions compatibles et la configuration<br>Resource Server JWT.|
|Google Cloud|Configurer projet OAuth, URI de redirection et secrets<br>Google.|
|DNS/TLS|Définir URLpubliques et certificats hors local.|
|Événements Keycloak|Choisir livraison/consommation, authentification, reprise<br>et déduplication.|



## **18. Points ouverts à arbitrer** 

|**ID**|**Question**|
|---|---|
|OPEN-01|Version exacte de Keycloak et stratégie de mise à niveau.|
|OPEN-02|Domaines/URL du realm par environnement et<br>terminaison TLS/proxyinverse.|
|OPEN-03|Bibliothèque OIDC React et stratégie de stockage des<br>tokens;évaluer BFF si nécessaire.|
|OPEN-04|Audiences exactes des trois API et mapping des<br>claims/roles/scopes.|
|OPEN-05|Permissions Admin REST API exactes du client Identity.|
|OPEN-06|Mécanisme de réception des événements Keycloak et<br>garanties de reprise/déduplication.|
|OPEN-07|Statuts ASPEN et comportements PENDING,<br>APPROVED, REJECTED, SUSPENDED, DISABLED,<br>PROVISIONING_FAILED.|
|OPEN-08|Approbateurs, données, notifications, délais et expiration<br>des demandes d’accès Google.|
|OPEN-09|Règles MFA selon les catégories d’utilisateurs.|
|OPEN-10|Durées de conservation des sessions,IP et User-Agent.|
|OPEN-11|Politique de révocation des sessions, refresh tokens et<br>access tokens.|
|OPEN-12|Haute disponibilité, sauvegarde, restauration et<br>supervision enproduction.|



ASPEN — Intégration de Keycloak | Version 1.0 | 10 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

## **19. Risques et mesures** 

|**Risque**|**Impact**|**Mesure**|
|---|---|---|
|Confusion<br>authentification/autorisation|Droits métier mal appliqués|Keycloak authentifie ; Security<br>Service décide.|
|Redirect URIs tropouvertes|Interception de codes/tokens|Allowlist stricte,PKCE,state/nonce.|
|Privilèges Admin excessifs|Compromission des comptes|Client dédié, privilèges minimaux et<br>rotation.|
|Divergence Keycloak/ASPEN|Accès indu ou blocage erroné|Source de vérité par attribut,<br>workflows idempotents et<br>réconciliation.|
|Appel Keycloak à chaque requête|Latence et dépendance|Validation locale et cache JWKS.|
|Liaison Google par e-mail seul|Prise de contrôle de compte|Liaison explicite et preuve de<br>contrôle.|
|Perte de base Keycloak|Panne d’authentification|Volumes persistants et restauration<br>testée.|



## **20. Definition of Done** 

- Les parcours OIDC et logout fonctionnent dans les environnements prévus. 

- Les trois microservices valident les JWT selon le contrat commun. 

- Les comptes ASPEN non actifs sont bloqués côté backend. 

- Identity Service administre Keycloak uniquement via le client technique autorisé. 

- Google SSO et la demande d’accès respectent les règles de liaison et d’approbation. 

- Le déploiement Docker et la base dédiée sont persistants, documentés et testés. 

- Les tests Must et les contrôles de sécurité essentiels sont réussis. 

- Les secrets sont exclus du code source et des journaux. 

- Les procédures de configuration, sauvegarde et reprise sont documentées. 

- Les points ouverts bloquants sont arbitrés. 

## **Annexe A — Synthèse des flux** 

8. Navigateur → Keycloak : OIDC Authorization Code + PKCE. 

9. Keycloak → navigateur : code d’autorisation puis tokens après échange OIDC. 

10. Frontend → Identity Service : Bearer JWT pour profil et statut ASPEN. 

11. Frontend → API ASPEN : Bearer JWT. 

12. Chaque API utilise discovery/JWKS pour valider localement le JWT ; pas d’appel de validation à chaque requête. 

13. Identity Service → Keycloak Admin REST API : opérations d’administration avec Client Credentials. 

14. Identity/Project Management → Security Service : décisions d’autorisation REST/JSON. 

15. Keycloak ↔ Google : fédération OIDC ; Google n’est pas un issuer accepté directement par les API ASPEN. 

## **Annexe B — Glossaire** 

|**Terme**|**Définition**|
|---|---|
|Keycloak|Serveur degestion d’identité et d’accès.|
|Realm|Espace isolé de configuration et d’identités dans<br>Keycloak.|
|OIDC|Couche d’identité construite au-dessus d’OAuth 2.0.|
|Authorization Code + PKCE|Flux OIDC adapté aux applications publiques avec<br>protection du code d’autorisation.|
|JWT|Jeton signé contenant des claims.|



ASPEN — Intégration de Keycloak | Version 1.0 | 11 

||ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT|
|---|---|
|JWKS|Ensemble de clés publiques permettant de vérifier les<br>signatures.|
|Identity Brokering|Mécanisme par lequel Keycloak délègue l’authentification<br>à un fournisseur externe.|
|Client Credentials|Flux OAuth 2.0 d’authentification d’un service auprès d’un<br>autre système.|
|Admin REST API|API administrative Keycloak.|
|Fail closed|En cas d’incertitude ou de panne d’un contrôle<br>obligatoire,l’accès est refusé.|



## **Annexe C — Note de validation** 

Ce PRD formalise les décisions déjà retenues pour ASPEN et les exigences nécessaires à leur réalisation. Les points ouverts de la section 18 doivent être arbitrés avant la configuration finale et l’implémentation. Les versions, URL, bibliothèques et paramètres d’exploitation non encore décidés ne sont pas figés par ce document. 

ASPEN — Intégration de Keycloak | Version 1.0 | 12 

