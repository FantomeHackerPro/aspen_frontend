# Sécurité côté frontend 

Guide de référence pour protéger les applications web frontend (SPA, SSR, sites statiques) et leurs utilisateurs. Il s'aligne sur l' **OWASP Top 10** , l' **OWASP ASVS** et les recommandations de la **MDN Web Security** . 

## 1. Principe fondamental : le client n'est pas de confiance 

Tout ce qui s'exécute dans le navigateur est **visible, modifiable et contournable** par l'utilisateur (ou par un attaquant) : code JavaScript, variables, stockage local, requêtes réseau, validations. 

Considérations qui en découlent : 

- La sécurité **réelle** (autorisation, validation, logique métier, limitation de débit) se joue côté **serveur** . Le frontend en est une couche complémentaire et ergonomique. 

- Aucun **secret** (clé privée, mot de passe, jeton d'accès à un service tiers privé) ne doit être inclus dans le code ou le bundle. 

- Masquer un bouton ou une route selon le rôle améliore l'expérience, mais **ne remplace jamais** le contrôle d'accès côté API. 

- Le frontend a pour rôle principal de **ne pas être le vecteur** d'attaques contre ses propres utilisateurs (XSS, détournement de session, hameçonnage, etc.). 

## 2. Modèle de menaces 

|Menace|Description|Parade principale|
|---|---|---|
|XSS (Cross-Site Scripting)|Injection de script exécuté<br>dans le contexte de la page|Échappement,<br>assainissement, CSP,<br>Trusted Types|
|CSRF|Requête forgée à l'insu de<br>l'utilisateur authentifié|Cookies<br>`SameSite`, jetons<br>anti-CSRF, vérification<br>d'origine|
|Vol de session / jeton|Exfiltration d'un jeton<br>d'authentification|Cookies<br>`HttpOnly`, durée<br>de vie courte, CSP|
|Clickjacking|Page intégrée dans une<br>iframe invisible|`frame-ancestors`,<br>`X-`<br>`Frame-Options`|
|Attaque de la chaîne<br>d'approvisionnement|Dépendance ou script tiers<br>compromis|Audit, verrouillage, SRI,<br>limitation des tiers|



1 / 13 

|Menace|Description|Parade principale|
|---|---|---|
|Redirection ouverte|Redirection vers un site<br>malveillant|Liste blanche de<br>destinations|
|Fuite de données|Données sensibles<br>exposées (stockage, logs,<br>source maps)|Minimisation, chiffrement,<br>hygiène de build|
|Injection via<br>`postMessage`/<br>iframes|Messages inter-fenêtres<br>non vérifiés|Vérification stricte de<br>l'origine|
|Attaque par force brute /<br>bourrage d'identifiants|Tentatives massives de<br>connexion|Limitation côté serveur,<br>MFA, CAPTCHA|



## 3. Prévention du XSS 

Le XSS reste la vulnérabilité frontend la plus critique : un script injecté s'exécute avec **tous les droits de l'utilisateur** sur votre origine. 

### 3.1 Types 

- **Stocké** : contenu malveillant enregistré en base puis réaffiché (commentaires, profils). 

- **Réfléchi** : donnée de l'URL renvoyée dans la page. 

- **Basé sur le DOM** : le JavaScript client insère lui-même une donnée non fiable dans le DOM. 

### 3.2 Règles 

1. **Utiliser l'échappement automatique** des frameworks (JSX, templates Vue et Angular) et ne jamais le désactiver sans raison documentée. 

2. **Interdire ou isoler** les API dangereuses : 

   - `innerHTML` , `outerHTML` , `insertAdjacentHTML` , `document.write dangerouslySetInnerHTML` (React), `v-html` (Vue), `[innerHTML]` et `bypassSecurityTrust*` (Angular) 

   - `eval` , `new Function` , `setTimeout("chaîne")` 

3. Pour insérer du texte, utiliser `textContent` et non `innerHTML` . 

4. Si l'affichage de HTML riche est indispensable (éditeur de contenu, Markdown), **assainir** avec une bibliothèque éprouvée (DOMPurify) avec une liste blanche stricte de balises et d'attributs. 

2 / 13 

5. Valider et encoder les données **selon le contexte de sortie** : HTML, attribut, URL, JavaScript, CSS n'ont pas les mêmes règles d'échappement. 

6. Filtrer les schémas d'URL dans les liens et sources dynamiques : accepter `https:` , `mailto:` , `tel:` ; refuser `javascript:` , `data:` et `vbscript:` . 

7. Ne jamais construire de HTML ou de requête par concaténation de chaînes issues de l'utilisateur. 

```
import DOMPurify from 'dompurify';
```

```
// Contenu HTML riche : assainissement avec liste blanche stricte
const clean = DOMPurify.sanitize(userHtml, {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'p', 'ul', 'ol', 'li', 'br'],
  ALLOWED_ATTR: ['href', 'rel'],
});
// Validation d'un lien fourni par l'utilisateur
function safeUrl(input: string): string | null {
  try {
    const url = new URL(input, window.location.origin);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href :
null;
  } catch {
    return null;
  }
}
```

### 3.3 Trusted Types 

Sur les navigateurs compatibles, activer **Trusted Types** via la CSP pour forcer toute insertion de HTML à passer par une politique explicite : 

```
Content-Security-Policy: require-trusted-types-for 'script'; trusted-types
default dompurify
```

## 4. Content Security Policy (CSP) 

La CSP est la **seconde ligne de défense** contre le XSS : elle limite les sources de scripts, styles, images et connexions autorisées. 

3 / 13 

### 4.1 Politique de départ recommandée 

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-{RANDOM}' 'strict-dynamic';
  style-src 'self' 'nonce-{RANDOM}';
  img-src 'self' data: https:;
  font-src 'self';
  connect-src 'self' https://api.votre-domaine.com;
  frame-ancestors 'none';
  base-uri 'none';
  object-src 'none';
  form-action 'self';
  upgrade-insecure-requests;
```

### 4.2 Bonnes pratiques 

- Préférer une CSP **par nonce ou par empreinte (hash)** plutôt qu'une liste de domaines : les listes de domaines sont souvent contournables. 

- **Bannir** **`'unsafe-inline'` et** **`'unsafe-eval'`** pour les scripts. Si un outil l'exige, le remplacer ou le justifier par écrit. 

- Le nonce doit être **généré aléatoirement à chaque réponse** par le serveur ; il est donc incompatible avec un hébergement strictement statique, auquel cas on utilise des hashs. 

- Déployer d'abord en mode observation ( `Content-Security-Policy-Report-Only` + `report-to` ), corriger les violations, puis passer en mode bloquant. 

- Restreindre `connect-src` aux seules API utilisées. 

- Superviser les rapports de violation. 

## 5. Authentification et gestion de session 

### 5.1 Où stocker le jeton ? 

|Emplacement|Accessible par<br>JS (donc XSS)|Exposé au CSRF|Recommandation|
|---|---|---|---|
|`localStorage`/|Oui|Non|À éviter pour les jetons|
|`sessionStorage`|||sensibles|
|Cookie sans<br>`HttpOnly`|Oui|Oui|À éviter|



4 / 13 

|Emplacement|Accessible par<br>JS (donc XSS)|Exposé au CSRF|Recommandation|
|---|---|---|---|
|Cookie<br>`HttpOnly`+<br>`Secure`+<br>`SameSite`|Non|Oui (atténué par<br>`SameSite`et jeton<br>anti-CSRF)|**Recommandé pour les**<br>**sessions**|
|Mémoire JavaScript<br>(variable)|Oui, mais<br>éphémère|Non|Acceptable pour un jeton<br>d'accès court, couplé à un<br>refresh en cookie<br>`HttpOnly`|



**Modèle conseillé** : un cookie de session ou de rafraîchissement `HttpOnly; Secure; SameSite=Lax` (ou `Strict` ), éventuellement avec un jeton d'accès de courte durée conservé uniquement en mémoire. Pour les SPA modernes, le motif **BFF (Backend For Frontend)** garde les jetons côté serveur et n'expose au navigateur qu'un cookie de session. 

```
Set-Cookie: __Host-session=abc123; Path=/; Secure; HttpOnly; SameSite=Lax;
Max-Age=3600
```

Le préfixe `__Host-` interdit le paramètre `Domain` et force `Secure` et `Path=/` , ce qui renforce l'isolation du cookie. 

### 5.2 OAuth 2.0 et OpenID Connect 

- Utiliser le flux **Authorization Code avec PKCE** pour les SPA ; **ne plus utiliser le flux Implicit** . 

- Valider le paramètre `state` (et `nonce` en OIDC) pour prévenir CSRF et rejeu. 

- Ne pas développer soi-même la cryptographie ni le protocole : utiliser une bibliothèque ou un fournisseur d'identité reconnu (Keycloak, Auth0, Entra ID, etc.). Les `redirect_uri` sont enregistrées de façon exacte côté fournisseur. 

### 5.3 JWT côté client 

- Le contenu d'un JWT est **lisible** (simplement encodé en Base64) : n'y mettre aucune donnée sensible. 

- Ne jamais **faire confiance** à un JWT décodé côté client pour prendre une décision d'autorisation ; seul le serveur le vérifie. 

- Durée de vie courte, rotation du jeton de rafraîchissement, révocation possible. 

5 / 13 

### 5.4 Parcours de connexion 

- Proposer l' **authentification multifacteur (MFA)** ou les **passkeys (WebAuthn)** . 

- Messages d'erreur génériques (« Identifiants incorrects ») pour ne pas révéler l'existence d'un compte. 

- Autoriser les gestionnaires de mots de passe : attributs `autocomplete="username"` , `"current-password"` , `"new-password"` ; ne pas bloquer le collage. 

- Prévoir la **déconnexion** réelle (invalidation côté serveur) et la déconnexion après inactivité pour les applications sensibles. 

Nettoyer l'état applicatif (caches, stores) à la déconnexion. 

## 6. Protection contre le CSRF 

Le CSRF concerne surtout les authentifications **par cookie** . 

- Définir `SameSite=Lax` ou `Strict` sur les cookies de session. 

- Utiliser un **jeton anti-CSRF** (synchronizer token ou double-submit cookie signé) pour toute requête modifiant l'état ( `POST` , `PUT` , `PATCH` , `DELETE` ), transmis dans un entête personnalisé ( `X-CSRF-Token` ). 

- Le serveur vérifie les en-têtes `Origin` et `Referer` . 

- Ne jamais modifier de données via une requête `GET` . 

- Une API authentifiée par en-tête `Authorization: Bearer` (et non par cookie) n'est pas exposée au CSRF, mais l'est davantage au vol par XSS. 

```
const csrfToken = document.querySelector<HTMLMetaElement>('meta[name="csrf-
token"]')?.content;
```

```
await fetch('/api/orders', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken ??
'' },
  body: JSON.stringify(payload),
});
```

## 7. CORS et communication réseau 

- CORS est une **protection du navigateur** configurée par le serveur ; ce n'est pas un mécanisme d'authentification. 

- Autoriser une **liste blanche explicite** d'origines ; ne jamais combiner `AccessControl-Allow-Origin: *` avec `Access-Control-Allow-Credentials: true` . 

6 / 13 

- Ne pas refléter aveuglément l'en-tête `Origin` reçu. 

- **HTTPS partout** , activer **HSTS** ( `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` ), éviter tout contenu mixte. 

- Ne jamais placer de données sensibles (jetons, identifiants, données personnelles) dans l' **URL** : elle est journalisée, mise en cache et transmise via l'en-tête `Referer` . 

## 8. En-têtes de sécurité HTTP 

À définir au niveau du serveur, du CDN ou de la plateforme d'hébergement. 

|En-tête|Valeur recommandée|Rôle|
|---|---|---|
|`Content-Security-`<br>`Policy`|voir section 4|Limite les sources<br>exécutables|
|`Strict-Transport-`|`max-age=63072000;`|Force HTTPS|
|`Security`|`includeSubDomains; preload`||
|`X-Content-Type-`<br>`Options`|`nosniff`|Empêche la détection de<br>type MIME|
|`Referrer-Policy`|`strict-origin-when-cross-`<br>`origin`|Limite la fuite d'URL|
|`Permissions-Policy`|`camera=(), microphone=(),`<br>`geolocation=()`|Désactive les API inutiles|
|`Cross-Origin-`<br>`Opener-Policy`|`same-origin`|Isole la fenêtre de navigation|
|`Cross-Origin-`<br>`Resource-Policy`|`same-site`ou<br>`same-origin`|Limite le chargement de<br>ressources par d'autres<br>origines|
|`Cross-Origin-`<br>`Embedder-Policy`|`require-corp`(si isolation<br>nécessaire)|Isolation inter-origines|
|`X-Frame-Options`|`DENY`(complément de<br>`frame-`<br>`ancestors`)|Anti-clickjacking hérité|
|`Cache-Control`|`no-store`sur les pages<br>authentifiées|Évite la mise en cache de<br>données privées|



Contrôler le résultat avec des outils comme **securityheaders.com** ou **Mozilla Observatory** . 

7 / 13 

## 9. Clickjacking et intégration iframe 

- Interdire l'intégration de vos pages par défaut : `frame-ancestors 'none'` (ou liste blanche précise). 

- Lorsque vous intégrez du contenu tiers, utiliser l'attribut `sandbox` avec le minimum de permissions et `referrerpolicy` . 

```
<iframe src="https://partenaire.example" sandbox="allow-scripts allow-forms"
referrerpolicy="no-referrer" loading="lazy"></iframe>
```

- Ne jamais combiner `allow-scripts` et `allow-same-origin` pour un contenu non fiable : le bac à sable perdrait son effet. 

## 10. Stockage côté navigateur 

- **Ne pas stocker de données sensibles** (jetons longue durée, données personnelles, données de santé ou bancaires) dans `localStorage` , `sessionStorage` , IndexedDB ou le cache du service worker. 

- Si un stockage local est nécessaire (mode hors-ligne), limiter les données, définir une durée de vie et les **purger à la déconnexion** . 

- Le chiffrement côté client n'est efficace que si la clé n'est pas stockée au même endroit que les données. 

- Préférer `sessionStorage` à `localStorage` pour les données temporaires (il est limité à l'onglet). 

- Désactiver l'autocomplétion ( `autocomplete="off"` ) et la mise en cache des champs hautement sensibles quand c'est pertinent. 

## 11. Validation et traitement des entrées 

- Valider au **plus tôt** (type, longueur, format, plage) pour l'ergonomie, mais **toujours revalider côté serveur** . 

- Préférer la **liste blanche** (ce qui est autorisé) à la liste noire (ce qui est interdit). Utiliser un schéma de validation (Zod, Yup, Valibot) partagé avec le backend lorsque c'est possible. 

- **Fichiers téléversés** : contrôler type MIME, extension et taille côté client pour l'expérience utilisateur, mais le contrôle décisif (contenu réel, antivirus, renommage) se fait côté serveur. Ne jamais afficher un fichier utilisateur depuis votre origine principale si son type n'est pas maîtrisé. 

- **Paramètres d'URL et** **`location.hash`** : toujours les traiter comme non fiables. 

8 / 13 

**Redirections** : n'accepter que des chemins relatifs internes ou des destinations d'une liste blanche. 

```
const ALLOWED_REDIRECTS = new Set(['/tableau-de-bord', '/profil',
'/commandes']);
```

```
function safeRedirect(target: string | null): string {
  return target && ALLOWED_REDIRECTS.has(target) ? target : '/tableau-de-
bord';
}
```

## 12. Liens externes, `postMessage` et API de la fenêtre 

- Les liens ouvrant un nouvel onglet vers un site externe portent `rel="noopener noreferrer"` (les navigateurs récents appliquent `noopener` par défaut avec 

- `target="_blank"` , mais l'indiquer reste une bonne pratique). 

- Avec `window.postMessage` : 



- **émettre** avec une origine cible explicite (jamais `"*"` pour des données sensibles) ; 

- **recevoir** en vérifiant `event.origin` contre une liste blanche, puis valider la structure du message. 

```
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://app.votre-domaine.com') return;
  const parsed = messageSchema.safeParse(event.data);
  if (!parsed.success) return;
  handle(parsed.data);
});
```

- Éviter la **pollution de prototype** : ne pas fusionner récursivement des objets issus de l'utilisateur sans filtrer `__proto__` , `constructor` , `prototype` ; utiliser `Object.create(null)` ou `Map` pour des dictionnaires. 

## 13. Dépendances et chaîne d'approvisionnement 

Les bibliothèques tierces représentent souvent la majorité du code livré : c'est une surface d'attaque majeure. 

- **Versionner** le fichier de verrouillage ( `package-lock.json` , `pnpm-lock.yaml` ) et installer avec `npm ci` en CI. 

- Auditer régulièrement : `npm audit` , **Dependabot** , **Renovate** , **Snyk** , **OSV-Scanner** . 

9 / 13 

- Limiter le nombre de dépendances, surtout transitives ; évaluer maintenance, popularité et mainteneurs avant d'ajouter une bibliothèque. 

- Se méfier des **scripts d'installation** ( `postinstall` ) : `npm config set ignorescripts true` en CI quand c'est possible. 

- Attention au **typosquatting** (noms proches de paquets connus) et à la confusion de dépendances (paquets internes vs publics) : utiliser des **scopes** privés. 

- Activer l'authentification forte (2FA) sur les comptes de publication de vos propres paquets. 

- **Scripts tiers** (analytique, chat, publicité) : les charger avec parcimonie, depuis des sources fiables, et sous contrôle de la CSP. 

- **Subresource Integrity (SRI)** pour toute ressource chargée depuis un CDN : 

```
<script src="https://cdn.example.com/lib@1.2.3/lib.min.js"
        integrity="sha384-..."
        crossorigin="anonymous"></script>
```

- Utiliser des versions **épinglées** (jamais `latest` ) pour les ressources externes. Générer un **SBOM** (CycloneDX, SPDX) pour inventorier les composants. 

## 14. Secrets, configuration et build 

- **Aucun secret dans le dépôt ni dans le bundle** : les variables d'environnement préfixées pour le client ( `VITE_` , `NEXT_PUBLIC_` , `REACT_APP_` ) sont **publiques** par construction. 

- Les clés d'API destinées au navigateur doivent être **restreintes** (par domaine, par service, par quotas) et considérées comme publiques. Toute opération nécessitant une clé privée passe par le backend. 

- Analyser le dépôt à la recherche de secrets ( **gitleaks** , **trufflehog** , détection de secrets GitHub) en hook de pré-commit et en CI. 

- **Source maps** : ne pas les publier publiquement en production, ou les téléverser uniquement vers l'outil de suivi d'erreurs. 

- Supprimer les `console.log` contenant des données, les commentaires sensibles et les fonctionnalités de débogage du bundle de production. 

- Séparer clairement les configurations de développement, de test et de production. Si un secret a fuit : **le révoquer immédiatement** puis le remplacer ; le supprimer de l'historique Git ne suffit pas. 

10 / 13 

## 15. Gestion des erreurs et de la journalisation 

- Ne jamais afficher à l'utilisateur de traces d'appels, de requêtes SQL ou de détails d'infrastructure. 

- Messages d'erreur génériques côté interface, détails côté journaux serveur. 

- Ne jamais journaliser de mots de passe, jetons, numéros de carte ni données 

- personnelles dans la console ou dans les outils de suivi (Sentry, analytique). Activer le **masquage** ( _scrubbing_ ) des données sensibles. 

- Surveiller les rapports CSP et les erreurs inhabituelles comme signaux d'attaque. 

## 16. Protection de la vie privée et conformité (RGPD) 

- **Minimisation** : ne collecter que les données nécessaires. 

- **Consentement** préalable pour les traceurs non essentiels (cookies d'analytique et de publicité) ; bandeau conforme, refus aussi simple que l'acceptation. 

- Informer clairement sur les finalités et les destinataires ; faciliter l'accès, la rectification et la suppression des données. 

- Contrôler les services tiers qui reçoivent des données de vos utilisateurs (polices, cartes, analytique) : hébergement local des polices et bibliothèques lorsque c'est possible. 

- Pour les applications destinées à des mineurs ou traitant des données sensibles, consulter le DPO ou le juriste de l'organisation. 

## 17. Sécurité des frameworks : points d'attention 

|Framework|Points spécifiques|
|---|---|
|**React**|Éviter<br>`dangerouslySetInnerHTML`; valider les<br>`href`dynamiques ; attention aux données<br>sérialisées injectées dans le HTML en SSR|
|**Vue**|Éviter<br>`v-html`; ne jamais compiler de templates<br>issus de l'utilisateur ; attention à<br>`:href`dynamique|
|**Angular**|Ne pas contourner le_sanitizer_<br>(<br>`bypassSecurityTrust*`) ; utiliser le client HTTP<br>avec protection XSRF intégrée|



11 / 13 

|Framework|Points spécifiques|
|---|---|
|**Next.js / Nuxt (SSR)**|Ne pas exposer de variables privées au client ;<br>protéger les routes API ; échapper les données<br>sérialisées dans le HTML initial ; vérifier<br>l'autorisation côté serveur dans les_server actions_<br>et gestionnaires de routes|
|**Svelte**|Éviter<br>`{@html ...}`avec contenu non assaini|



## 18. Intégrer la sécurité au cycle de développement 

- **Modélisation des menaces** légère lors de la conception de toute fonctionnalité sensible (authentification, paiement, téléversement). 

- **Lint de sécurité** : `eslint-plugin-security` , `eslint-plugin-no-unsanitized` , règles interdisant `eval` et `innerHTML` . 

- **Analyse statique (SAST)** : CodeQL, Semgrep, SonarQube. 

- **Analyse des dépendances (SCA)** et des secrets en CI à chaque _pull request_ . 

- **Tests dynamiques (DAST)** : OWASP ZAP sur l'environnement de prévisualisation. 

- **Revue de code** avec une section sécurité dans le modèle de PR. 

- **Tests de pénétration** périodiques et programme de signalement responsable ( `/.well-known/security.txt` ). 

- **Sensibilisation** : formation régulière de l'équipe aux principales vulnérabilités. 

- **Plan de réponse aux incidents** : qui alerter, comment révoquer les clés et sessions, comment déployer un correctif en urgence. 

## 19. Checklist de sécurité avant mise en production 

### Contenu et exécution 

- Aucune utilisation non justifiée de `innerHTML` , `dangerouslySetInnerHTML` , `v-html` , `eval` 

- Tout HTML riche est assaini (DOMPurify, liste blanche stricte) 

- CSP déployée en mode bloquant, sans `unsafe-inline` ni `unsafe-eval` pour les scripts 

- Trusted Types activé là où c'est possible 

- Liens et redirections dynamiques validés (schémas et destinations) 

12 / 13 

### Authentification et sessions 

- Jetons de session en cookie `HttpOnly; Secure; SameSite` (ou BFF) 

- OAuth/OIDC avec Authorization Code + PKCE ; `state` et `nonce` vérifiés 

- Protection CSRF en place pour les requêtes modifiant l'état 

- MFA ou passkeys proposés ; limitation de débit côté serveur 

- Déconnexion qui invalide la session côté serveur et purge l'état local 

### Réseau et en-têtes 

- HTTPS partout, HSTS activé, aucun contenu mixte 

- En-têtes de sécurité configurés et contrôlés (Observatory) 

- CORS en liste blanche ; pas de `*` avec identifiants 

- `frame-ancestors` défini ; iframes tierces en `sandbox` 

### Dépendances et build 

- `npm audit` / SCA sans vulnérabilité critique ou élevée non traitée 

- Fichier de verrouillage versionné ; versions des CDN épinglées avec SRI Aucun secret dans le code, le bundle ou l'historique Git (scan effectué) 

- Source maps non publiques ; aucun `console.log` sensible en production 

### Données et vie privée 

- Aucune donnée sensible dans `localStorage` , l'URL ou les journaux Consentement aux traceurs conforme au RGPD 

- Messages d'erreur sans fuite d'informations techniques 

- Contrôles d'autorisation et de validation réalisés côté serveur 

## 20. Ressources 

- **OWASP** : Top 10, ASVS, Cheat Sheet Series (XSS Prevention, CSRF Prevention, Content Security Policy, HTML5 Security, DOM based XSS Prevention). 

- **MDN Web Docs** : section _Security_ . 

- **web.dev** : guides CSP, Trusted Types, COOP/COEP. 

- **Outils** : DOMPurify, Mozilla Observatory, CSP Evaluator, OWASP ZAP, Semgrep, gitleaks, Snyk, OSV-Scanner. 

- Guide complémentaire : **Bonnes pratiques de développement frontend** . 

13 / 13 

