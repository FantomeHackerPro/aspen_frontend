ASPEN | PRODUCT REQUIREMENTS DOCUMENT 

# **ASPEN** 

## **INTÉGRATION DE KEYCLOAK AU FRONTEND REACT** 

_Parcours OIDC, session côté client et intégration Aurora_ 

_Version 1.0 — Base de travail à valider_ 

_8 décembre 2026_ 

ASPEN — PRD v1.0 

ASPEN | PRODUCT REQUIREMENTS DOCUMENT 

### **Fiche de contrôle** 

Produit : ASPEN — plateforme web de gestion et simulation de projets Statut : base de travail à valider avant implémentation Référence : PRD ASPEN — Intégration de Keycloak v1.0 et décisions d’architecture consolidées. 

### **1. Résumé exécutif** 

Ce PRD définit l’intégration de Keycloak au frontend ASPEN basé sur React et Aurora. Le frontend déclenche OIDC, traite le callback, gère l’état de connexion et appelle les API avec un access token émis par Keycloak. Il ne collecte ni ne transmet les mots de passe aux microservices. 

### **2. Décisions retenues** 

- Frontend unique ASPEN, dépôt aspen-frontend, basé sur Aurora Free. 

- Baseline : React 19, TypeScript 5.9, Vite 7, React Router 7, MUI 7, Emotion et Sass. 

- Keycloak realm aspen. 

- OpenID Connect Authorization Code Flow avec PKCE S256. 

- Client SPA public ; aucun client secret dans le navigateur. 

- Stockage des tokens en mémoire par défaut ; toute autre stratégie doit être justifiée par une analyse de sécurité. 

- Google est fédéré via Keycloak ; le frontend n’utilise pas de token Google pour appeler les APIs. 

### **3. Objectifs** 

- Connexion OIDC sécurisée dans Aurora. 

- Adapter Login à la redirection Keycloak et Sign up au processus de demande d’accès ASPEN. 

- Gérer callback, erreurs, renouvellement selon politique retenue et logout. 

- Joindre l’access token Keycloak aux appels API. 

- Récupérer le profil et le statut du compte auprès d’Identity Service. 

- Ne pas considérer les guards frontend comme un contrôle d’autorisation. 

### **4. Hors périmètre** 

- Installation Docker/PostgreSQL de Keycloak. 

- Validation JWT dans les microservices. 

- Administration directe des comptes Keycloak depuis React. 

- Stockage ou vérification des mots de passe dans le frontend ou Identity Service. 

- Décision des permissions métier, qui relève de Security Service. 

ASPEN — PRD v1.0 

ASPEN | PRODUCT REQUIREMENTS DOCUMENT 

### **5. Parcours fonctionnels** 

#### **Connexion standard** 

- L’utilisateur sélectionne Se connecter. 

- Le frontend génère state, nonce lorsque requis et paramètres PKCE S256. 

- Le navigateur est redirigé vers le endpoint d’autorisation Keycloak du realm aspen. 

- Keycloak authentifie et redirige vers l’URI callback autorisée avec un code. 

- Le client OIDC échange le code contre les tokens selon PKCE. 

- Le frontend récupère profil et statut ASPEN auprès d’Identity Service. 

- L’accès à l’interface est adapté au statut ; le backend reste responsable du contrôle effectif. 

#### **Google et demande d’accès** 

- Le parcours Google est déclenché via Keycloak Identity Brokering. 

- Les API reçoivent uniquement un token émis par Keycloak. 

- La liaison Google à un compte existant exige une procédure sécurisée ; l’égalité d’e-mail seule est insuffisante. 

- Un nouvel utilisateur peut initier une demande d’accès, sans activation immédiate avant approbation et provisioning. 

#### **Déconnexion** 

- Le frontend appelle le mécanisme OIDC logout, respecte les URI post-logout autorisées et efface l’état local. 

- La révocation immédiate de tous les access tokens n’est pas présumée ; la durée de vie et la politique de révocation restent à définir. 

### **6. Exigences fonctionnelles** 

- KCF-001 — MustUtiliser OIDC Authorization Code Flow avec PKCE S256. 

- KCF-002 — MustRediriger le navigateur vers Keycloak ; aucun mot de passe n’est transmis à Identity Service. 

- KCF-003 — MustUtiliser le realm aspen sauf configuration d’environnement documentée. 

- KCF-004 — MustUtiliser un client SPA public sans secret client dans le bundle ou le navigateur. 

- KCF-005 — MustLimiter redirect URIs, web origins et post-logout URIs à une allowlist explicite. 

- KCF-006 — MustProtéger le flux avec state, PKCE et nonce lorsque requis ; rejeter les retours invalides. 

- KCF-007 — MustTraiter callback, refus, expiration et erreurs techniques avec un état UI explicite. 

- KCF-008 — MustConserver les tokens en mémoire par défaut ; pas de localStorage par défaut. 

- KCF-009 — MustJoindre l’access token Keycloak en Bearer aux appels API protégés. 

- KCF-010 — MustRécupérer profil et statut ASPEN auprès d’Identity Service. 

- KCF-011 — MustEffectuer logout OIDC et nettoyer l’état frontend. 

- KCF-012 — MustNe jamais envoyer un token Google aux APIs ASPEN. 

- KCF-013 — MustTransformer Sign up en demande d’accès soumise à approbation, sans activation directe. 

ASPEN — PRD v1.0 

ASPEN | PRODUCT REQUIREMENTS DOCUMENT 

- KCF-014 — MustTraiter les guards frontend comme UX uniquement ; les API restent protégées côté serveur. 

### **7. Intégration Aurora** 

- Réutiliser MainLayout/AuthLayout, navigation, formulaires, notifications et thème. 

- Adapter Login pour déclencher la redirection OIDC, sans formulaire local de mot de passe. 

- Adapter Sign up au workflow de demande d’accès. 

- Centraliser configuration OIDC, client API, gestion des erreurs et contexte d’authentification. 

- Conserver MUI/Emotion/Sass ; ne pas ajouter Tailwind comme socle. 

- Personnaliser les pages Keycloak de manière cohérente avec ASPEN sans supprimer les protections natives. 

### **8. Exigences non fonctionnelles** 

- HTTPS hors local ; PKCE S256 ; allowlist stricte ; aucun secret dans le navigateur. 

- Aucun token complet ni code d’autorisation dans les logs. 

- États UI explicites : chargement, erreur, session expirée, compte non actif. 

- Versions de la bibliothèque OIDC épinglées et compatibles avec Aurora. 

- Configuration distincte par environnement. 

### **9. Tests et critères d’acceptation** 

- Connexion Authorization Code + PKCE réussie. 

- State incorrect et callback invalide rejetés. 

- Absence de secret dans le bundle et pas de token localStorage par défaut. 

- Appels API avec Bearer token Keycloak. 

- Compte ASPEN non actif bloqué côté backend. 

- Google SSO retourne un token émis par Keycloak. 

- Logout termine la session OIDC et nettoie l’état frontend. 

- Redirections non autorisées refusées. 

### **10. Livrables** 

- Configuration du client public aspen-frontend documentée. 

- Module OIDC React/TypeScript, callback, logout et gestion d’erreurs. 

- Adaptation des écrans Aurora Login et Sign up. 

- Clients API avec Bearer token et récupération du profil Identity. 

- Tests frontend et documentation des variables d’environnement. 

### **11. Points ouverts** 

- Bibliothèque OIDC React exacte et version. 

- Choix SPA directe versus BFF ; mémoire retenue comme baseline provisoire. 

ASPEN — PRD v1.0 

ASPEN | PRODUCT REQUIREMENTS DOCUMENT 

- Durées access/refresh token et règles de renouvellement. 

- URI frontend et callback exactes par environnement. 

- Gestion détaillée des statuts PENDING, APPROVED, REJECTED, SUSPENDED, DISABLED et PROVISIONING_FAILED. 

- Design des pages Keycloak et politique MFA. 

ASPEN — PRD v1.0 

