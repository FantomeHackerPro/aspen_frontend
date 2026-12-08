# Règles de sécurité (guide SEC)

Source : `docs/Sécurité côté frontend.md` (aligné OWASP Top 10 / ASVS / MDN). Une règle par ligne, ID stable SEC-xx. Indicateurs : **[AUTO]** = automatisable (lint, test, CI, outil), **[REVUE]** = contrôle manuel. Règles non applicables à une SPA React listées en fin de fichier.

## Principe fondamental (§1–2)

- SEC-01 Le navigateur est un environnement non fiable : toute sécurité réelle (autorisation, validation, métier, rate-limit) se joue côté serveur ; le frontend est une couche ergonomique. [REVUE]
- SEC-02 Masquer un bouton ou une route selon le rôle améliore l'UX mais ne remplace jamais le contrôle d'accès côté API. [REVUE] — AUR-023
- SEC-03 Aucun secret (clé privée, mot de passe, jeton de service privé) dans le code ou le bundle. [AUTO] → scan gitleaks/trufflehog en CI + revue
- SEC-04 Modéliser légèrement les menaces lors de la conception de toute fonctionnalité sensible (auth, paiement, upload). [REVUE]

## Prévention du XSS (§3)

- SEC-05 Utiliser l'échappement automatique des frameworks (JSX) et ne jamais le désactiver sans raison documentée. [REVUE]
- SEC-06 Interdire les API dangereuses : `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `eval`, `new Function`, `setTimeout("chaîne")`. [AUTO] → ESLint `eslint-plugin-no-unsanitized`, `eslint-plugin-security`, règle `no-eval`
- SEC-07 Pour insérer du texte, utiliser `textContent`, jamais `innerHTML`. [AUTO] → lint/no-unsanitized
- SEC-08 Si du HTML riche est indispensable (éditeur, Markdown), assainir avec DOMPurify et une liste blanche stricte de balises/attributs. [AUTO partiel] → revue + test unitaire du sanitizer ; dépendance à ajouter (justifier, cf. BP-66)
- SEC-09 Valider et encoder les données selon le contexte de sortie (HTML, attribut, URL, JS, CSS) ; ne jamais construire HTML/requête par concaténation de chaînes utilisateur. [REVUE]
- SEC-10 Filtrer les schémas d'URL dynamiques : accepter `https:`, `mailto:`, `tel:` ; refuser `javascript:`, `data:`, `vbscript:`. [AUTO] → test unitaire de la fonction de validation d'URL
- SEC-11 Activer Trusted Types via CSP (`require-trusted-types-for 'script'`) là où le navigateur le permet. [REVUE] → config CSP + test navigateur

## Content Security Policy (§4)

- SEC-12 CSP par nonce ou par empreinte (hash), pas par listes de domaines ; bannir `'unsafe-inline'` et `'unsafe-eval'` pour les scripts (justification écrite sinon). [REVUE] → CSP Evaluator + test E2E
- SEC-13 Hébergement statique Vite = pas de nonce par réponse → utiliser des **hashs** de script/style ; vérifier la compatibilité `style-src` avec Emotion/MUI (exception `unsafe-inline` potentiellement requise → à documenter, cf. `decisions-and-conflicts.md`). [REVUE]
- SEC-14 Déployer d'abord en `Content-Security-Policy-Report-Only` + `report-to`, corriger les violations, puis passer en mode bloquant. [REVUE]
- SEC-15 Restreindre `connect-src` aux seules API utilisées ; superviser les rapports de violation. [REVUE]

## Authentification et session (§5)

- SEC-16 Flux OAuth2/OIDC : **Authorization Code + PKCE** pour la SPA ; ne plus utiliser Implicit ; valider `state` et `nonce`. [AUTO partiel] → tests du wrapper OIDC (succès, annulation, erreur, expiration, logout)
- SEC-17 Utiliser une bibliothèque/provider OIDC reconnu (keycloak-js, Keycloak) ; ne pas implémenter la crypto ni le protocole soi-même ; `redirect_uri` enregistrées de façon exacte. [REVUE]
- SEC-18 Stockage des jetons : éviter `localStorage`/`sessionStorage` ; cookie `HttpOnly; Secure; SameSite=Lax|Strict` recommandé ; mémoire JS acceptable pour un jeton d'accès court ; motif BFF possible. **Conflit avec PRD (keycloak-js mémoire) → décision dans `decisions-and-conflicts.md`.** [AUTO partiel] → revue + test de non-persistance
- SEC-19 JWT : contenu lisible (Base64) → aucune donnée sensible ; ne jamais faire confiance à un JWT décodé côté client pour autoriser ; durée de vie courte, rotation du refresh, révocation possible. [REVUE]
- SEC-20 Parcours de connexion : proposer MFA/passkeys ; messages d'erreur génériques (« identifiants incorrects ») ; `autocomplete="username"/"current-password"/"new-password"` ; ne pas bloquer le collage. [REVUE]
- SEC-21 Déconnexion réelle (invalidation côté serveur/Keycloak) + nettoyage de l'état local (stores, caches). [AUTO] → test E2E logout

## CSRF (§6)

- SEC-22 Cookies de session : `SameSite=Lax` ou `Strict` ; jeton anti-CSRF (header `X-CSRF-Token`) pour toute requête modifiant l'état ; le serveur vérifie `Origin`/`Referer` ; jamais de mutation en `GET`. [REVUE] — API en `Authorization: Bearer` non exposée au CSRF (cf. PRD : tokens en mémoire)

## CORS et réseau (§7)

- SEC-23 CORS = protection navigateur côté serveur, pas un mécanisme d'auth ; liste blanche explicite d'origines ; jamais `Access-Control-Allow-Origin: *` avec credentials ; ne pas refléter `Origin` aveuglément. [REVUE] — côté backend
- SEC-24 HTTPS partout, HSTS (`max-age=63072000; includeSubDomains; preload`), aucun contenu mixte. [REVUE] — hébergement
- SEC-25 Ne jamais placer de données sensibles (jetons, identifiants, données perso) dans l'URL (journaux, cache, `Referer`). [AUTO partiel] → revue + lint

## En-têtes de sécurité HTTP (§8)

- SEC-26 Configurer au niveau serveur/plateforme : CSP, HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` restrictif, COOP/CORP/COEP, `X-Frame-Options: DENY`, `Cache-Control: no-store` sur pages authentifiées. [REVUE] → securityheaders.com / Mozilla Observatory

## Clickjacking et iframes (§9)

- SEC-27 Interdire l'intégration des pages par défaut (`frame-ancestors 'none'` ou liste blanche) ; iframe tiers avec `sandbox` minimal et `referrerpolicy` ; ne jamais combiner `allow-scripts` + `allow-same-origin` pour du non fiable. [REVUE]

## Stockage navigateur (§10)

- SEC-28 Ne pas stocker de données sensibles (jetons longue durée, données personnelles, santé, bancaires) dans `localStorage`, `sessionStorage`, IndexedDB ou cache service worker. [AUTO partiel] → revue + test ; les préférences non sensibles (thème) restent admises — cf. `aurora-inventory.md` (`src/lib/utils.ts`)
- SEC-29 Stockage local si nécessaire : données minimales, durée de vie, purge à la déconnexion ; préférer `sessionStorage` à `localStorage` pour le temporaire ; `autocomplete="off"` sur champs hautement sensibles. [REVUE]

## Validation et entrées (§11)

- SEC-30 Valider au plus tôt (type, longueur, format, plage) pour l'ergonomie, toujours revalider côté serveur ; préférer la liste blanche ; schéma de validation (Zod/Yup/Valibot) si possible. [AUTO partiel] → tests + revue
- SEC-31 Fichiers téléversés : contrôler MIME, extension, taille côté client (UX) ; le contrôle décisif (contenu, antivirus, renommage) est serveur ; ne jamais afficher un fichier utilisateur depuis l'origine principale si le type n'est pas maîtrisé. [REVUE]
- SEC-32 Paramètres d'URL et `location.hash` toujours traités comme non fiables ; redirections limitées aux chemins relatifs internes ou liste blanche de destinations. [AUTO] → test unitaire `safeRedirect` + revue

## Liens externes, postMessage, fenêtre (§12)

- SEC-33 Liens `target="_blank"` vers l'externe : `rel="noopener noreferrer"` ; `window.postMessage` : émettre avec origine cible explicite (jamais `*` pour données sensibles), recevoir en vérifiant `event.origin` (liste blanche) puis valider la structure ; éviter la pollution de prototype (`__proto__`, `constructor`, `prototype`). [AUTO partiel] → tests unitaires

## Dépendances et supply chain (§13)

- SEC-34 Lockfile versionné + `npm ci`/`pnpm i --frozen-lockfile` en CI ; audit régulier (`npm audit`, Dependabot, Renovate, Snyk, OSV-Scanner) ; versions épinglées, jamais `latest`. [AUTO] → CI
- SEC-35 `npm config set ignore-scripts true` en CI quand possible ; évaluer maintenance/typosquatting/confusion de dépendances (scopes privés) ; 2FA sur les comptes de publication. [AUTO partiel] → CI + revue
- SEC-36 Scripts tiers (analytique, chat, pub) : parcimonie, sources fiables, sous contrôle CSP ; SRI pour ressources CDN ; versions épinglées ; SBOM (CycloneDX/SPDX). [REVUE]

## Secrets, configuration, build (§14)

- SEC-37 Variables `VITE_*` publiques par construction : aucun secret ; clés d'API navigateur restreintes (domaine, service, quotas) et considérées publiques ; toute opération à clé privée passe par le backend. [AUTO] → scan bundle + revue (AUR-NFR-003)
- SEC-38 Détection de secrets en hook pre-commit et CI (gitleaks, trufflehog, GitHub secret scanning). [AUTO]
- SEC-39 Source maps non publiques en production ou téléversées uniquement vers l'outil d'erreurs ; pas de `console.log` avec données ni commentaires sensibles ni debug dans le bundle ; configs dev/test/prod séparées ; secret fui → révoquer immédiatement. [AUTO partiel] → build config + revue

## Erreurs et journalisation (§15)

- SEC-40 Jamais de stack traces, requêtes SQL ou détails d'infrastructure à l'utilisateur ; messages génériques côté UI ; ne jamais journaliser mots de passe, jetons, numéros de carte ni données personnelles (console, Sentry, analytique) ; scrubbing activé ; surveiller rapports CSP. [AUTO partiel] → tests + config Sentry + revue (AUR-NFR-005)

## Vie privée / RGPD (§16)

- SEC-41 Minimisation des données ; consentement préalable pour traceurs non essentiels (refus aussi simple qu'acceptation) ; informer finalités/destinataires ; faciliter accès, rectification, suppression ; contrôler les services tiers recevant des données ; héberger polices/bibliothèques localement quand possible. [REVUE]

## Points spécifiques React (§17)

- SEC-42 Éviter `dangerouslySetInnerHTML` ; valider les `href` dynamiques (schémas URL — cf. SEC-10). [AUTO] → lint + tests

## Cycle de développement (§18–19)

- SEC-43 Lint de sécurité (`eslint-plugin-security`, `eslint-plugin-no-unsanitized`, règles `eval`/`innerHTML`) + SAST (CodeQL, Semgrep, SonarQube) + SCA + scan secrets à chaque PR. [AUTO] → CI
- SEC-44 DAST (OWASP ZAP) sur l'environnement de prévisualisation ; revue de code avec section sécurité dans le modèle de PR ; tests de pénétration périodiques ; `/.well-known/security.txt` ; plan de réponse aux incidents (alerte, révocation clés/sessions, correctif urgence). [REVUE]

## Non applicable à cette SPA React

- `v-html` (Vue), `[innerHTML]`/`bypassSecurityTrust*` (Angular), `{@html}` (Svelte) — framework différent ; équivalent React couvert par SEC-06/SEC-42.
- Next.js/Nuxt : variables privées serveur, `_server actions_`, routes API, données sérialisées dans le HTML initial — pas de SSR dans ce projet (artefact statique Vite, PRD §14).
- CSRF par cookie de session et jeton anti-CSRF (SEC-22) — l'auth se fait par `Authorization: Bearer` en mémoire (PRD §8/§9.1) ; les mutations restent à protéger côté backend.
- Modèle BFF / cookie `HttpOnly` de session (SEC-18) — écart consigné avec le PRD dans `decisions-and-conflicts.md` ; si le BFF est retenu plus tard, cette règle redevient applicable.
- MFA/passkeys et limitation de débit : mis en œuvre côté Keycloak/backend, pas dans le code React — le frontend se limite à SEC-20 (parcours) et SEC-21 (logout).
- Clickjacking/iframe (SEC-27) : pertinent uniquement si des iframes sont introduits ; à réactiver lors d'un audit si besoin.
