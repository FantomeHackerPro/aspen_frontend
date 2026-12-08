ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

## **ASPEN** 

# **PRODUCT REQUIREMENTS DOCUMENT** 

### **Intégration du template React Aurora dans ASPEN** 

**Version 1.0 — Référentiel frontend commun à l’ensemble du projet** 

Statut : PRD initial — base de validation fonctionnelle et technique Date : 7 décembre 2026 

ASPEN — Intégration du template Aurora | Version 1.0 | 1 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

### **Fiche documentaire** 

|**Élément**|**Valeur**|
|---|---|
|Produit|ASPEN —plateforme web degestion et de simulation deprojets|
|Composant|Application frontend unique ASPEN|
|Template de référence|Aurora Free React Material UI v1.0.0 fournipar leporteur duprojet|
|Dépôt cible|aspen-frontend (dépôt indépendant des trois microservices<br>backend)|
|Périmètre|Intégration, adaptation et exploitation d’Aurora pour l’ensemble des<br>domaines ASPEN|
|Statut|PRD initial — base de validation fonctionnelle et technique|
|Backend consommé|IdentityService,SecurityService et Project Management Service|
|Authentification|Keycloak — realm aspen — OIDC Authorization Code + PKCE|



ASPEN — Intégration du template Aurora | Version 1.0 | 2 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

### **1. Résumé exécutif** 

Le présent PRD définit l’intégration du template Aurora Free React Material UI v1.0.0 comme socle frontend commun de toute la plateforme ASPEN. Il ne s’agit pas d’un frontend réservé à Identity Service : une seule application web ASPEN, construite à partir d’Aurora, porte l’expérience utilisateur de tous les domaines fonctionnels et consomme les trois microservices backend. 

Le frontend constitue un projet logiciel indépendant, déployable séparément des microservices. Il fournit une identité visuelle cohérente, une navigation unifiée, une gestion centralisée de l’authentification OIDC, des clients API partagés, des contrôles d’interface basés sur les permissions et des espaces fonctionnels modulaires. 

### **2. Objectifs** 

- Adopter Aurora Free v1.0.0 comme base visuelle et technique unique du frontend ASPEN. 

- Construire une application React commune aux domaines Identity, Security et Project Management, ainsi qu’aux futurs domaines ASPEN. 

- Réutiliser les layouts, composants, formulaires, tableaux, graphiques et paramètres Aurora lorsqu’ils répondent aux besoins. 

- Remplacer progressivement les données de démonstration par des données issues des APIs backend. 

- Offrir une expérience homogène : navigation, composants, notifications, formulaires, erreurs, thèmes et accessibilité. 

- Intégrer Keycloak avec OIDC Authorization Code + PKCE sans implémenter l’authentification dans les microservices. 

- Permettre l’évolution indépendante du frontend sans coupler son code aux structures internes des bases de données backend. 

### **3. Portée et principes structurants** 

#### **3.1 Principe fondamental : un frontend pour tout ASPEN** 

Le template Aurora sera utilisé pour le frontend de l’ensemble du projet ASPEN. Il ne sera pas copié dans chaque microservice et il n’existera pas un frontend distinct par service backend. Le dépôt aspen-frontend contiendra une seule application web avec des domaines fonctionnels séparés dans le code. 

|**Élément**|**Décision d’architecture**|
|---|---|
|Frontend|Une application React ASPEN basée sur Aurora.|
|Identity Service|Microservice backend indépendant ; consommé par le frontend via<br>API.|
|Security Service|Microservice backend indépendant ; consommé par le frontend et<br>utilisépour les décisions d’autorisation.|
|Project Management Service|Microservice backend indépendant ; consommé par le frontend pour<br>les organisations, projets, planning, ressources, finances, exécution<br>et reporting.|
|Keycloak|Fournisseur d’identité externe;flux OIDC depuis le frontend.|
|Bases de données|Aucune base backend n’est accessible directement depuis le<br>navigateur.|



#### **3.2 Inclus** 

- Initialisation du dépôt frontend et intégration du code Aurora. 

- Adaptation de l’identité graphique, des thèmes, layouts, routes et composants partagés. 

- Architecture par domaines fonctionnels et intégration des trois microservices. 

- Authentification, callback OIDC, gestion des états de session côté client et déconnexion. 

- Navigation et affichage conditionnés par les permissions fournies par les services backend. 

- Écrans communs et écrans fonctionnels ASPEN : accueil, dashboard, profil, organisations, projets, planification, ressources, finances, paramètres et administration selon les droits. 

ASPEN — Intégration du template Aurora | Version 1.0 | 3 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

- Gestion des états de chargement, erreurs, notifications, formulaires, tableaux, filtres, pagination et responsive design. 

- Tests frontend, qualité, documentation, build et déploiement. 

#### **3.3 Exclus** 

- Implémentation des règles métier dans le frontend à la place des microservices. 

- Accès direct à PostgreSQL ou à toute base de données backend. 

- Authentification locale par mot de passe dans React ou stockage de secrets Keycloak dans le navigateur. 

- Décision finale d’autorisation côté frontend : les microservices restent les points d’application de sécurité. 

- Implémentation du moteur de simulation. Le frontend pourra accueillir ultérieurement son interface lorsque le service et ses contrats seront définis. 

- Réécriture complète du template sans justification ; la démarche privilégiée est l’adaptation incrémentale. 

### **4. Analyse du template Aurora et baseline technique** 

L’analyse de l’archive Aurora Free v1.0.0 fournie, telle que documentée dans le PRD Identity v1.6 et sa consolidation v2.0, identifie la base technique et les éléments réutilisables ci-dessous. Les pages présentes sont des exemples de départ, et non des fonctionnalités ASPEN déjà opérationnelles. 

|**Élément constaté dans Aurora**|**Usage prévu dans ASPEN**|
|---|---|
|React 19|Socle de l’application frontend.|
|TypeScript 5.9(dépendances de développement)|Langage de référence des nouveaux développements TS/TSX.|
|Vite 7|Serveur de développement et outil de build.|
|React Router 7|Navigation,routespubliques/protégées et layouts.|
|Material UI 7 + Emotion|Bibliothèqueprincipale de composants et système de styles.|
|Sass|Styles complémentaires et stylespropres à certains composants.|
|Iconify|Bibliothèque d’icônes existante,à réutiliser de façon cohérente.|
|MUI X Data Grid|Tableaux de données lorsque pertinent et selon<br>licence/dépendances du template.|
|ECharts/echarts-for-react|Visualisations etgraphiques des tableaux de bord.|
|Pages Dashboard, Users, Account, Starter, Login, Sign up, Error 404|Références de mise en page à adapter, remplacer ou retirer selon le<br>besoin ASPEN.|
|MainLayout, AuthLayout, sidebar, topbar, footer, settings/theme<br>providers|Base des layouts communs ASPEN.|



#### **4.1 Règles de conservation des dépendances** 

- Conserver MUI et Emotion comme base de composants et de styles. 

- Conserver Sass lorsqu’il est déjà utilisé par le template. 

- Ne pas introduire Tailwind CSS dans la baseline actuelle. 

- Réutiliser les dépendances existantes avant d’en ajouter de nouvelles. 

- Axios peut être utilisé comme client HTTP commun si confirmé lors de l’intégration. 

- keycloak-js est la bibliothèque de référence envisagée pour l’intégration OIDC côté SPA ; sa configuration et son mode d’utilisation doivent être validés avec Keycloak. 

- React Hook Form et Zod ne sont pas imposés : examiner d’abord les conventions et composants de formulaire Aurora existants. 

- Vérifier la compatibilité des versions et licences avant toute mise à jour ou ajout de dépendance. 

### **5. Identité visuelle et expérience utilisateur** 

#### **5.1 Identité ASPEN** 

- Remplacer le nom, logo, textes, favicons, images de marque et métadonnées Aurora par l’identité ASPEN. 

- Utiliser le bleu nuit comme couleur principale validée. 

- Définir une palette cohérente de couleurs secondaires, accents, états, bordures et contrastes. 

ASPEN — Intégration du template Aurora | Version 1.0 | 4 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

- Maintenir une présentation SaaS moderne, claire et professionnelle. 

- Les écrans Keycloak personnalisés doivent être visuellement cohérents avec ASPEN, tout en restant hébergés par Keycloak. 

#### **5.2 Thèmes** 

|**Exigence**|**Règle**|
|---|---|
|Thème clair|Thèmepar défaut.|
|Thème sombre|Doit être développé/configuré ; il n’est pas livré complet par Aurora<br>dans l’archive analysée.|
|Bascule|L’utilisateur peut changer de thème depuis les paramètres ou le<br>contrôleglobalprévu.|
|Persistance|Le choix est conservé selon une stratégie définie au niveau de<br>l’application ; la source de préférence et le comportement multi-<br>appareil restent à arbitrer.|
|Cohérence|Tous les domaines ASPEN, composants, graphiques et états doivent<br>respecter les deux thèmes.|



#### **5.3 Responsive et accessibilité** 

- Les layouts doivent s’adapter aux écrans desktop, tablette et mobile. 

- Le menu latéral, les tableaux et formulaires doivent rester utilisables sur des écrans réduits. 

- Les composants interactifs doivent être utilisables au clavier et présenter des libellés accessibles. 

- Les contrastes, focus visibles, messages d’erreur et états de validation doivent être cohérents. 

- Les graphiques doivent proposer des informations textuelles ou alternatives lorsque nécessaire. 

### **6. Architecture fonctionnelle du frontend** 

Le frontend est organisé par domaines fonctionnels. Les éléments transverses (routes, layouts, thème, composants communs, clients HTTP et gestion de session) sont mutualisés. 

|**Domaine frontend**|**Responsabilitésprincipales**|**Backend/ système associé**|
|---|---|---|
|app / core|Initialisation, providers, configuration,<br>gestion des erreurs et contexteglobal.|Transverse|
|authentication|Démarrage OIDC, callback, état de<br>connexion,logout etguards UX.|Keycloak|
|dashboard|Accueil connecté, indicateurs, raccourcis et<br>synthèses.|Project Management, Identity, Security<br>selon données|
|identity / profile|Profil, coordonnées, préférences liées au<br>compte et informationspersonnelles.|Identity Service|
|organizations|Liste, création et gestion des organisations,<br>membres et invitations.|Project Management Service|
|projects|Liste, création, détails et cycle de vie des<br>projets.|Project Management Service|
|planning|WBS, activités, jalons, dépendances,<br>calendriers, baselines et vues de<br>planification.|Project Management Service|
|resources|Ressources, affectations, disponibilité,<br>charge et conflits.|Project Management Service|
|finance|Budgets,coûts et indicateurs financiers.|Project Management Service|
|execution / reporting|Avancement, suivi, tableaux de bord et<br>rapports.|Project Management Service|
|administration / access|Administration des rôles et permissions<br>exposés aux utilisateurs habilités.|Security Service et API métiers selon<br>propriété|
|settings|Préférences d’affichage, thème et<br>paramètres utilisateur.|Frontend + Identity selon nature de la<br>préférence|



#### **6.1 Organisation cible indicative du code** 

aspen-frontend/ public/ src/ 

app/                 # bootstrap, providers, configuration globale 

ASPEN — Intégration du template Aurora | Version 1.0 | 5 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

routes/              # routes publiques, protégées et layouts layouts/             # layouts authentifié et public, navigation components/          # composants communs réutilisables features/ authentication/ dashboard/ identity/ organizations/ projects/ planning/ resources/ finance/ execution/ reporting/ administration/ settings/ services/ http/               # client HTTP commun, interceptors maîtrisés keycloak/           # intégration OIDC identity/           # client Identity Service security/           # client Security Service project-management/ # client Project Management Service theme/                # thème MUI ASPEN clair/sombre et design tokens hooks/ types/ utils/ assets/ main.tsx .env.example package.json vite.config.ts tsconfig.json 

Cette organisation est une cible logique. L’intégration doit partir de la structure réelle d’Aurora et déplacer/renommer les fichiers progressivement, sans imposer une réécriture globale. 

### **7. Navigation et routes** 

La navigation est commune à toute l’application. Les entrées visibles dépendent du contexte et des permissions, mais la protection effective est toujours appliquée par les APIs. 

|**Espace**|**Exemples de routes indicatives**|**Accès**|
|---|---|---|
|Public|/ ; /login; /access-request; /auth/callback|Public ou redirection Keycloak|
|Dashboard|/app/dashboard|Utilisateur authentifié et compte ASPEN<br>actif|
|Profil|/app/profile; /app/preferences|Utilisateur authentifié|
|Organisations|/app/organizations; /app/organizations/:id|Selonpermissions organisation|
|Projets|/app/projects; /app/projects/:projectId|Selon accès auprojet|
|Planification|/app/projects/:projectId/planning|Selonpermissionsprojet|
|Ressources|/app/projects/:projectId/resources|Selonpermissionsprojet|
|Finances|/app/projects/:projectId/finance|Selonpermissionsprojet|
|Exécution/rapports|/app/projects/:projectId/execution; /reports|Selonpermissionsprojet|
|Administration|/app/admin/*|Permissions administratives spécifiques|



ASPEN — Intégration du template Aurora | Version 1.0 | 6 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

### **8. Authentification et intégration Keycloak** 

- Le frontend redirige l’utilisateur vers Keycloak, realm aspen, via OIDC Authorization Code Flow avec PKCE S256. 

- Le client OIDC du navigateur est un client public : aucun client_secret ne doit être embarqué dans le bundle frontend. 

- Les pages de connexion, récupération de compte et fédération Google sont hébergées par Keycloak et personnalisées pour correspondre à l’identité ASPEN. 

- Le formulaire Login Aurora est remplacé par un déclenchement de redirection OIDC ; React ne collecte ni ne transmet le mot de passe. 

- Le callback OIDC vérifie et traite le retour selon la bibliothèque OIDC retenue, avec protections state et nonce. 

- Les tokens doivent être conservés en mémoire autant que possible ; ne pas persister les tokens dans localStorage. 

- Le logout doit terminer la session Keycloak selon le mécanisme OIDC configuré et nettoyer l’état local. 

- Un login Keycloak réussi ne signifie pas automatiquement que l’utilisateur possède un compte ASPEN actif : l’application consulte Identity Service et bloque l’accès fonctionnel si le compte est pending, suspended ou disabled. 

- Google SSO passe par le courtage d’identité Keycloak. Les APIs ASPEN n’acceptent que les JWT émis par Keycloak pour ASPEN, pas les tokens Google. 

- Pour les utilisateurs Google nouveaux, le parcours est une demande d’accès soumise à approbation ; aucun compte actif ni accès immédiat ne doit être créé automatiquement. 

### **9. Intégration des trois microservices backend** 

|**API backend**|**Usages frontend**|**Règles d’intégration**|
|---|---|---|
|Identity Service|Profil et informations d’identité ASPEN, état<br>du compte, préférences/profil si exposées<br>par contrat.|Client API dédié ; aucun accès direct à<br>identity_db ; ne pas dupliquer la logique de<br>cycle de vie.|
|Security Service|Récupération des permissions ou capacités<br>utiles à l’affichage et à la navigation selon le<br>contrat défini.|Les permissions d’interface sont indicatives ;<br>le backend vérifie à nouveau chaque<br>opération.|
|Project Management Service|Organisations, invitations, adhésions,<br>projets, WBS, planification, ressources,<br>budgets,exécution et reporting.|Client API dédié ; les données métier projet<br>sont détenues par ce service.|



#### **9.1 Client HTTP commun** 

- Centraliser la configuration de base URL par service via variables d’environnement. 

- Centraliser les en-têtes communs, le correlation ID si fourni par la plateforme, les timeouts et la gestion des erreurs réseau. 

- Joindre le Bearer token Keycloak selon la stratégie OIDC retenue, sans exposer le token dans les logs. 

- Ne pas implémenter de retry automatique sur toutes les mutations ; distinguer les requêtes idempotentes des opérations non répétables. 

- Traiter séparément les réponses 401 (authentification invalide/expirée), 403 (accès refusé), 404, 409 (conflit métier), 422 (validation) et 5xx. 

- Ne pas masquer une panne de service par des données de démonstration en production. 

- Les contrats OpenAPI backend sont la référence pour les types de requête et réponse ; générer les types clients si l’outillage est retenu. 

#### **9.2 Configuration des environnements** 

|**Paramètre**|**Exemple de variable(nom indicatif)**|
|---|---|
|URL IdentityAPI|VITE_IDENTITY_API_BASE_URL|
|URL SecurityAPI|VITE_SECURITY_API_BASE_URL|
|URL Project Management API|VITE_PROJECT_API_BASE_URL|
|Issuer Keycloak|VITE_OIDC_ISSUER_URL|
|Client OIDC|VITE_OIDC_CLIENT_ID|
|Redirect URI|VITE_OIDC_REDIRECT_URI|
|Post-logout URI|VITE_OIDC_POST_LOGOUT_REDIRECT_URI|



ASPEN — Intégration du template Aurora | Version 1.0 | 7 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

Les variables VITE_* sont publiques et intégrées au bundle : aucun secret ne doit y être placé. Les valeurs d’environnement et domaines exacts restent à définir. 

### **10. Exigences fonctionnelles** 

|**ID**|**Exigence**<br>|**Priorité**|**Critère d’acceptation**<br>|
|---|---|---|---|
|AUR-001|Aurora Free React Material UI<br>v1.0.0 est le socle frontend<br>commun de tout ASPEN.|Must|Une seule application frontend<br>ASPEN est créée à partir du<br>template.|
|AUR-002|Le frontend est livré dans un<br>dépôt indépendant des trois<br>microservices backend.|Must|Le dépôt aspen-frontend peut<br>être construit et déployé<br>indépendamment.|
|AUR-003|Les domaines fonctionnels sont<br>organisés dans une application<br>React unique.|Must|Les fonctionnalités Identity,<br>Security et Project Management<br>sont accessibles via la même<br>navigation.|
|AUR-004|Réutiliser les<br>composants/layouts Aurora<br>pertinents avant de développer<br>des équivalents.|Must|Un inventaire de réutilisation est<br>établi et les duplications<br>injustifiées sont évitées.|
|AUR-005|Remplacer toute identité de<br>marque Aurora par l’identité<br>ASPEN.|Must|Logo, nom, favicons, titres et<br>métadonnées sont ASPEN.|
|AUR-006|Définir le thème MUI ASPEN<br>avec le bleu nuit comme couleur<br>principale.|Must|Les pages et composants<br>partagés utilisent les tokens<br>ASPEN.|
|AUR-007|Le thème clair est le thème par<br>défaut.|Must|Une première ouverture utilise le<br>thème clair sauf préférence<br>existante.|
|AUR-008|Un thème sombre complet est<br>disponible.|Must|Les pages, menus, formulaires,<br>tableaux et graphiques restent<br>lisibles en sombre.|
|AUR-009|L’utilisateur peut basculer entre<br>les thèmes.|Must|Le changement s’applique sans<br>rechargement complet et<br>respecte lapersistance définie.|
|AUR-010|Les routes publiques et<br>protégées sont définies<br>centralement.|Must|Un utilisateur non connecté est<br>redirigé vers Keycloak pour une<br>routeprotégée.|
|AUR-011|Le parcours Login déclenche<br>OIDC Authorization Code +<br>PKCE.|Must|Aucun mot de passe n’est<br>collecté par le frontend ASPEN.|
|AUR-012|Le frontend vérifie l’état du<br>compte ASPEN auprès<br>d’IdentityService après login.|Must|Un compte non actif ne peut<br>pas accéder aux espaces<br>protégés.|
|AUR-013|Le parcours Google est géré via<br>Keycloak.|Must|Le frontend n’intègre aucun flux<br>direct Google ni secret Google.|
|AUR-014|Le parcours Sign up Aurora est<br>remplacé par une demande<br>d’accès contrôlée.|Must|Aucune activation automatique<br>d’un compte ASPEN.|
|AUR-015|Le frontend consomme Identity<br>Service via son API<br>documentée.|Must|Profil et informations de compte<br>proviennent du backend.|
|AUR-016|Le frontend consomme Security<br>Service selon le contrat de<br>permissions.|Must|Les menus et actions sont<br>affichés selon les droits connus.|
|AUR-017|Le frontend consomme Project<br>Management Service pour tous<br>les domaines métierprojet.|Must|Les écrans projets ne reposent<br>pas sur des données de<br>démonstration enproduction.|
|AUR-018|Un client HTTP commun gère<br>configuration, erreurs et<br>authentification API.|Must|Les appels respectent les<br>conventions communes.|
|AUR-019|Les données de démonstration<br>Aurora sont supprimées ou<br>isolées en mode<br>développement.|Must|Aucune donnée fictive ne se<br>présente comme réelle en<br>production.|



ASPEN — Intégration du template Aurora | Version 1.0 | 8 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

|**ID**|**Exigence**|**Priorité**|**Critère d’acceptation**|
|---|---|---|---|
|AUR-020|Les pages et composants<br>inutilisés sont recensés avant<br>suppression.|Should|Aucun retrait ne casse une<br>dépendance ou un composant<br>réutilisé.|
|AUR-021|Les écrans sont responsive et<br>utilisables au clavier.|Must|Les parcours essentiels<br>fonctionnent sur desktop,<br>tablette et mobile.|
|AUR-022|Les états loading, empty, error,<br>success et forbidden sont<br>cohérents.|Must|Chaque écran API gère ces<br>états explicitement.|
|AUR-023|Les routes et actions UI ne<br>remplacent jamais les contrôles<br>backend.|Must|Un appel API non autorisé est<br>rejeté même si l’UI a été<br>manipulée.|
|AUR-024|Les appels API et événements<br>d’interface sont testés.|Must|Tests unitaires et intégration<br>frontend couvrent les parcours<br>critiques.|
|AUR-025|Le build frontend est<br>reproductible et configurable par<br>environnement.|Must|Build de production sans secrets<br>ni dépendance aux données<br>locales.|



### **11. Exigences non fonctionnelles** 

|**ID**|**Exigence**|**Priorité**|**Critère d’acceptation**|
|---|---|---|---|
|AUR-NFR-001|TypeScript/TSX est utilisé pour<br>les nouveaux développements.|Must|Le code applicatif nouveau est<br>typé ; les exceptions sont<br>documentées.|
|AUR-NFR-002|Les dépendances sont<br>maîtrisées et verrouillées.|Must|Lockfile versionné ; mises à jour<br>contrôlées.|
|AUR-NFR-003|Le frontend ne stocke aucun<br>secret backend ou client OIDC<br>confidentiel.|Must|Inspection de configuration et<br>bundle sans secret.|
|AUR-NFR-004|Les tokens ne sont pas stockés<br>dans localStorage.|Must|Tests/revue de code confirment<br>lapolitique de stockage.|
|AUR-NFR-005|Les erreurs ne divulguent pas<br>d’informations sensibles.|Must|Messages utilisateurs distincts<br>des détails techniques internes.|
|AUR-NFR-006|Les performances de navigation<br>et de rendu sont surveillées.|Should|Mesures de build et de<br>performance établies.|
|AUR-NFR-007|Les composants communs sont<br>réutilisables et documentés.|Must|Les domaines utilisent le design<br>systempartagé.|
|AUR-NFR-008|Les environnements local,<br>test/staging et production sont<br>configurables.|Must|URLs et paramètres ne sont pas<br>codés en dur.|
|AUR-NFR-009|Le frontend est compatible avec<br>les navigateurs modernes ciblés.|Must|Matrice de navigateurs et tests à<br>confirmer.|
|AUR-NFR-010|L’accessibilité et le responsive<br>sont vérifiés sur les parcours<br>essentiels.|Must|Checklist de validation<br>documentée.|



### **12. Sécurité frontend** 

- Le navigateur est considéré comme un environnement non fiable. 

- Les routes protégées et composants masqués améliorent l’expérience utilisateur mais ne constituent pas une frontière de sécurité. 

- Chaque microservice valide son JWT et ses permissions côté serveur. 

- Les tokens et données personnelles ne sont pas écrits dans les logs console ou outils de télémétrie sans filtrage. 

- Les URLs de redirection OIDC et origines autorisées sont explicitement configurées côté Keycloak et APIs. 

- HTTPS est obligatoire hors environnement local de développement. 

- Les politiques CORS sont définies côté backend ; CORS ne remplace jamais l’autorisation. 

- Le rendu des contenus utilisateur doit éviter les injections XSS ; ne pas utiliser de rendu HTML non échappé sans justification et contrôle. 

- Les dépendances doivent être auditées et mises à jour selon une politique de sécurité. 

ASPEN — Intégration du template Aurora | Version 1.0 | 9 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

### **13. Stratégie de tests** 

- Tests unitaires des composants, hooks, fonctions utilitaires et gestionnaires d’état. 

- Tests de routes publiques/protégées et des états d’authentification. 

- Tests du flux OIDC en environnement de test : succès, annulation, erreur, expiration et logout. 

- Tests d’intégration des clients API avec réponses simulées conformes aux contrats OpenAPI. 

- Tests des réponses 401/403/404/409/422/5xx et des pannes réseau. 

- Tests de visibilité des menus/actions selon les permissions, sans confondre cela avec les tests d’autorisation backend. 

- Tests visuels ou de composants des thèmes clair/sombre et responsive. 

- Tests de non-régression des composants Aurora réutilisés. 

- Tests end-to-end des parcours essentiels : connexion, profil, organisation, création/consultation projet, planification et déconnexion. 

### **14. Déploiement et exploitation** 

- Le frontend est construit en artefact statique optimisé par Vite. 

- Le déploiement frontend est indépendant des déploiements des microservices. 

- Les URLs des services et paramètres OIDC sont injectés selon une stratégie de configuration documentée. 

- Les routes SPA doivent être correctement redirigées vers le point d’entrée de l’application par le serveur web/reverse proxy. 

- Les versions frontend et backend doivent être traçables pour faciliter le diagnostic de compatibilité API. 

- Prévoir une politique de cache des assets versionnés et de revalidation du document HTML. 

- Le domaine final, reverse proxy, stratégie CDN éventuelle et pipeline CI/CD restent à définir. 

### **15. Phasage recommandé** 

|**Phase**|**Travaux**|**Livrable/ critère de sortie**|
|---|---|---|
|1 — Audit et bootstrap|Inventaire Aurora, dépendances, scripts,<br>structure,licences,composants etpages.|Application Aurora démarre et build ;<br>inventaire de réutilisation.|
|2 — Socle ASPEN|Identité visuelle, thème clair/sombre,<br>layouts, routes, navigation, composants<br>communs.|Shell ASPEN cohérent, responsive et<br>testable.|
|3 — Authentification|Keycloak realm/client, OIDC PKCE, callback,<br>logout,compte actif via Identity.|Connexion et déconnexion sécurisées<br>fonctionnelles.|
|4 — Couche API|Clients Identity, Security, Project<br>Management, gestion erreurs et types API.|Connectivité API maîtrisée et testée.|
|5 — Domaines métier|Profil, organisations, projets, planning,<br>ressources, finances, exécution, reporting,<br>administration.|Écrans raccordés aux APIs réelles selon<br>disponibilité des contrats.|
|6 — Qualité et livraison|Tests E2E, accessibilité, performance,<br>sécurité,build et déploiement.|Frontend prêt pour intégration et recette.|



### **16. Dépendances et contrats requis** 

|**Dépendance**|**Éléments à obtenir/valider**|
|---|---|
|Keycloak|URL realm, client ID, redirect URIs, post-logout URI, scopes, claims,<br>audience, paramètres de session et thème ASPEN.|
|Identity Service|Endpoints profil, état du compte, préférences éventuelles, modèles<br>d’erreur et contrat deprovisioning/demande d’accès.|
|Security Service|Contrat de récupération des permissions/capacités, périmètre des<br>ressources,erreurs et stratégie de cache/rafraîchissement.|
||OpenAPI des organisations, invitations, adhésions, projets, activités,|
|Project Management Service|dépendances, calendriers, ressources, finances, exécution et<br>rapports.|
|Infrastructure|Domaines, HTTPS, reverse proxy, CORS, configuration<br>environnements,hébergement statique etpipeline CI/CD.|



ASPEN — Intégration du template Aurora | Version 1.0 | 10 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

|**Dépendance**|**Éléments à obtenir/valider**|
|---|---|
|Aurora|Archive source exacte, licence, version de dépendances, scripts de<br>build,conventions et éventuelles limites d’utilisation.|



### **17. Risques et mesures** 

|**Risque**|**Conséquence**|**Mesure**|
|---|---|---|
|Traiter Aurora comme un produit terminé|Les pages de démonstration seraient prises<br>pour des fonctionnalités ASPEN.|Inventorier et classer chaque<br>page/composant : réutiliser, adapter,<br>remplacer ou retirer.|
|Créer un frontend par microservice|Expérience fragmentée et duplication des<br>composants.|Maintenir un seul dépôt/application frontend<br>ASPEN.|
|Divergence entre permissions UI et backend|Fausse impression de sécurité.|Le backend reste l’autorité ; tests négatifs<br>sur les APIs.|
|Contrats API instables|Retards et adaptations répétées.|Valider OpenAPI et versionnement avec<br>chaque équipe backend.|
|Mauvaise gestion des tokens|Risque de compromission de session.|OIDC éprouvé, stockage mémoire privilégié,<br>aucunepersistance localStorage.|
|Thème sombre incomplet|Expérience incohérente.|Vérifier tous les composants, graphiques,<br>overlays et états.|
|Trop de modifications d’un coup|Régression des composants Aurora.|Adaptation incrémentale, tests et<br>suppression après analyse d’usage.|



### **18. Décisions établies et points à arbitrer** 

#### **18.1 Décisions établies** 

- Aurora Free React Material UI v1.0.0 est le template de référence du frontend ASPEN. 

- Il sera utilisé pour l’ensemble du projet ASPEN, et non uniquement pour Identity Service. 

- Une seule application frontend React sera placée dans le dépôt indépendant aspen-frontend. 

- Les trois microservices backend restent indépendants et exposent leurs APIs. 

- React 19, TypeScript 5.9, Vite 7, React Router 7, MUI 7, Emotion et Sass constituent la baseline identifiée dans l’archive. 

- MUI/Emotion sont conservés ; Tailwind n’est pas retenu dans la baseline. 

- Style SaaS moderne, bleu nuit principal, thème clair par défaut et thème sombre à développer. 

- Keycloak gère l’authentification via OIDC Authorization Code + PKCE ; Google SSO est brokerisé par Keycloak. 

- Le frontend ne stocke pas les tokens dans localStorage et ne décide pas seul des autorisations. 

#### **18.2 Points restant à arbitrer** 

- URL, domaine et stratégie de reverse proxy du frontend. 

- Bibliothèque OIDC finale et choix détaillé de gestion du callback/session dans React. 

- Stratégie de renouvellement silencieux et comportement exact à l’expiration de session. 

- Contrats OpenAPI et versions d’API des trois microservices. 

- Modèle de permissions renvoyé au frontend et fréquence de rafraîchissement. 

- Persistance des préférences de thème : local navigateur, profil Identity ou combinaison. 

- Bibliothèque et convention de formulaires/validation après audit des composants Aurora. 

- Politique de gestion d’état global et cache serveur/client. 

- Politique d’accessibilité, navigateurs supportés et seuils de performance. 

- Pipeline CI/CD, hébergement, monitoring frontend et gestion des erreurs de production. 

### **19. Livrables attendus** 

- Dépôt indépendant aspen-frontend initialisé à partir de l’archive Aurora. 

- Application ASPEN brandée et système de thème MUI clair/sombre. 

ASPEN — Intégration du template Aurora | Version 1.0 | 11 

ASPEN  |  PRODUCT REQUIREMENTS DOCUMENT 

- Layouts, routes et navigation globale. 

- Architecture frontend organisée par domaines fonctionnels. 

- Intégration OIDC Keycloak et parcours de demande d’accès. 

- Clients API Identity, Security et Project Management. 

- Écrans fonctionnels raccordés aux APIs selon le périmètre livré. 

- Tests unitaires, intégration et end-to-end. 

- Documentation d’installation, configuration, développement, build et déploiement. 

- Inventaire des composants Aurora conservés, adaptés, remplacés ou supprimés. 

### **20. Critères de recette globale** 

- Le frontend démarre, se teste et se construit indépendamment des trois microservices. 

- Une seule application ASPEN donne accès aux domaines fonctionnels couverts. 

- L’identité Aurora a été remplacée par l’identité ASPEN. 

- Les thèmes clair et sombre sont cohérents sur l’ensemble des pages livrées. 

- Le login redirige vers Keycloak avec OIDC Authorization Code + PKCE. 

- Un compte ASPEN non actif ne peut pas accéder aux pages métier même si Keycloak a authentifié l’utilisateur. 

- Les appels aux trois microservices utilisent les APIs documentées et ne contournent pas leurs autorisations. 

- Les données de démonstration ne sont pas utilisées comme données métier en production. 

- Les parcours essentiels sont testés et les erreurs réseau/API sont gérées proprement. 

- Le frontend peut être déployé sans redéployer les microservices backend. 

### **Annexe A — Terminologie** 

|**Terme**|**Définition**|
|---|---|
|Aurora|Template React Material UI Free v1.0.0 fourni comme socle<br>frontend.|
|Frontend ASPEN|Application web React unique couvrant les domaines de la<br>plateforme.|
|Identity Service|Microservice propriétaire de l’identité et du cycle de vie du compte<br>ASPEN.|
|SecurityService|Microservice responsable des décisions d’autorisation.|
|Project Management Service|Microservice propriétaire des organisations, projets et données de<br>gestion.|
|OIDC|OpenID Connect, protocole d’authentification basé sur OAuth 2.0.|
|PKCE|Proof Key for Code Exchange, protection du flux Authorization Code<br>pour clientpublic.|
|Design system|Ensemble partagé de tokens, composants, styles et règles<br>d’expérience utilisateur.|



### **Annexe B — Règle de portée** 

Ce PRD établit une règle structurante pour ASPEN : Aurora est le socle d’un frontend commun à toute la plateforme. Les microservices ne contiennent pas de copie du template et ne possèdent pas chacun leur interface autonome. Les futurs domaines fonctionnels ASPEN doivent s’intégrer dans cette application commune, sauf décision d’architecture ultérieure explicitement validée. 

ASPEN — Intégration du template Aurora | Version 1.0 | 12 

