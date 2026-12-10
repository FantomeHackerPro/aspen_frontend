# PRD ASPEN — Intégration de Keycloak dans la vue d'authentification v1.0

Version 1.0 — 9 décembre 2026 — Projet `aspen-frontend` (React + Vite, template Aurora)

## 1. Contexte et objectifs

Le frontend ASPEN dispose déjà d'une vue de connexion. Ce document spécifie comment y intégrer Keycloak (realm `aspen`) pour deux modes d'authentification :

- **Authentification classique** (email / mot de passe) saisie dans la vue React d'ASPEN, **sans redirection** vers la page de connexion Keycloak.
- **Authentification Google**, via le fournisseur d'identité Google configuré dans Keycloak (*identity brokering*), sans affichage de l'écran de connexion Keycloak.

Objectifs :

- Conserver l'identité visuelle de la vue de connexion existante.
- Obtenir dans les deux cas des tokens émis par Keycloak, validés côté backend par JWT/JWKS (Identity, Security, Project Management).
- Appliquer les règles du guide « Sécurité côté frontend » (aucun token persistant dans `localStorage`, aucun secret dans le bundle).

## 2. Périmètre

**Inclus :** vue de connexion (formulaire + bouton Google), service d'authentification, initialisation au démarrage, routes protégées, injection du token dans les appels API, déconnexion, gestion des erreurs, configuration Keycloak nécessaire.

**Exclus :** inscription, mot de passe oublié, MFA, autres fournisseurs sociaux, gestion fine des rôles dans l'interface, installation de Keycloak (voir le PRD Installation Keycloak).

## 3. Décisions d'architecture

| # | Décision | Justification | Conséquence |
| --- | --- | --- | --- |
| D1 | Connexion classique via le flux **Direct Access Grants** (grant `password`) | Permet de garder la vue de connexion d'ASPEN sans redirection | L'application manipule le mot de passe ; pas de MFA ni d'actions requises Keycloak ; flux déprécié dans OAuth 2.1 |
| D2 | Connexion Google via **Authorization Code + PKCE (S256)** avec `kc_idp_hint=google` | Google interdit la saisie de ses identifiants dans une page tierce ; l'indice saute l'écran Keycloak | L'utilisateur voit la page Google puis revient dans ASPEN |
| D3 | Bibliothèque `keycloak-js` pour le flux Google uniquement ; `fetch` natif pour le flux classique | `keycloak-js` ne supporte pas le grant `password` | Deux sources de session à unifier dans un service unique |
| D4 | Tokens conservés **en mémoire** uniquement | Réduit l'impact d'une faille XSS | Une session classique est perdue au rechargement de la page (voir 6.4) |
| D5 | Client Keycloak **public** unique `aspen-frontend` | Un frontend ne peut pas garder de secret | Aucun `client_secret` dans le code |

Si le guide de sécurité ou l'encadrement impose PKCE pour tous les flux, la décision D1 doit être revue : la vue de connexion deviendrait alors un simple bouton de redirection, ce qui contredit l'exigence « pas de redirection vers Keycloak » pour le mode classique.

## 4. Configuration de Keycloak

### 4.1 Client `aspen-frontend` (realm `aspen`)

| Paramètre | Valeur |
| --- | --- |
| Client authentication | Off (client public) |
| Standard flow | On |
| Direct access grants | On |
| Valid redirect URIs | `http://localhost:5173/*` et l'URL de production `/*` |
| Valid post logout redirect URIs | `http://localhost:5173/*` et l'URL de production `/*` |
| Web origins | `http://localhost:5173` et l'URL de production (autorise le CORS) |
| Advanced → PKCE Code Challenge Method | `S256` |

### 4.2 Google Cloud Console

1. Créer un projet puis un identifiant **ID client OAuth** de type « Application Web ».
2. Renseigner l'URI de redirection autorisée : `https://<hôte-keycloak>/realms/aspen/broker/google/endpoint`.
3. Relever l'ID client et le secret, à saisir uniquement dans Keycloak.

### 4.3 Fournisseur d'identité Google dans Keycloak

Identity providers → Google :

- **Alias** : `google` (valeur utilisée par `kc_idp_hint`).
- **Client ID / Client secret** : valeurs de la section 4.2.
- **Trust email** : On (l'adresse Google est vérifiée).
- **Sync mode** : `import`.
- Scopes par défaut : `openid profile email`.

### 4.4 Parcours de première connexion et liaison de comptes

Par défaut, Keycloak peut afficher ses propres pages lors de la première connexion Google. Pour qu'aucun écran Keycloak n'apparaisse :

- Dans Authentication → flow **first broker login**, passer l'exécution **Review Profile** à `Disabled`.
- Si un compte classique existe déjà avec la même adresse email, Keycloak demande de confirmer la liaison. Pour lier automatiquement, dupliquer le flow et utiliser « Automatically set existing user » à la place de la confirmation. Ce choix n'est acceptable que si **Trust email** est actif et si les comptes classiques ont leur email vérifié, sinon un tiers pourrait prendre le contrôle d'un compte en créant un compte Google avec la même adresse.

### 4.5 Protection contre la force brute

Le formulaire classique expose le grant `password` : activer Realm settings → Security defenses → **Brute force detection** (verrouillage temporaire après échecs répétés).

## 5. Configuration du frontend

### 5.1 Dépendance

```bash
npm i keycloak-js
```

### 5.2 Variables d'environnement

```bash
# .env.development
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=aspen
VITE_KEYCLOAK_CLIENT_ID=aspen-frontend
```

Ces valeurs sont publiques (embarquées dans le bundle). Le fichier `.env` est relu uniquement au redémarrage de `npm run dev`.

```ts
// src/vite-env.d.ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KEYCLOAK_URL: string;
  readonly VITE_KEYCLOAK_REALM: string;
  readonly VITE_KEYCLOAK_CLIENT_ID: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

### 5.3 Page de vérification SSO silencieuse

Nécessaire pour restaurer une session Google au rechargement (voir 6.4) :

```html
<!-- public/silent-check-sso.html -->
<!doctype html>
<html>
  <body>
    <script>
      parent.postMessage(location.href, location.origin);
    </script>
  </body>
</html>
```

### 5.4 Structure des fichiers

```
src/
  auth/
    authService.ts      # logique d'authentification (section 7)
    PrivateRoute.tsx    # garde de route (section 9)
  pages/
    Login.tsx           # vue de connexion existante, adaptée (section 8)
  api/
    client.ts           # instance axios + intercepteur (section 9)
  main.tsx              # initialisation avant le rendu
public/
  silent-check-sso.html
```

## 6. Spécification fonctionnelle

### 6.1 Parcours A — Connexion classique

1. L'utilisateur saisit email et mot de passe dans la vue ASPEN et valide.
2. Le frontend envoie `POST {KC_URL}/realms/aspen/protocol/openid-connect/token` avec `grant_type=password`, `client_id`, `username`, `password`, `scope=openid`.
3. En cas de succès, access token, refresh token et date d'expiration sont stockés en mémoire.
4. L'utilisateur est redirigé vers la page demandée initialement (ou `/`).
5. En cas d'échec, un message d'erreur s'affiche dans la vue (section 10).

### 6.2 Parcours B — Connexion Google

1. L'utilisateur clique sur « Continuer avec Google ».
2. `keycloak.login({ idpHint: 'google', redirectUri })` redirige vers Google, sans écran Keycloak.
3. Après authentification, Google renvoie vers Keycloak, qui renvoie vers ASPEN avec un code.
4. `keycloak.init()` échange le code (PKCE) contre les tokens au chargement de l'application.
5. L'utilisateur arrive sur la page demandée, authentifié.

À la première connexion, Keycloak crée le compte local à partir du profil Google (sync mode `import`).

### 6.3 Parcours C — Appels API

Chaque requête vers les microservices porte l'en-tête `Authorization: Bearer <access_token>`. Le token est renouvelé automatiquement s'il expire dans moins de 30 secondes. Si le renouvellement échoue, la session est supprimée et l'utilisateur est renvoyé vers `/login`.

### 6.4 Parcours D — Rechargement de la page

- **Session Google** : restaurée par `check-sso` silencieux, tant que la session SSO Keycloak est active et que les cookies Keycloak sont accessibles. En production, héberger Keycloak et l'application sous le même domaine parent (par exemple `auth.aspen.example` et `app.aspen.example`) pour éviter le blocage des cookies tiers.
- **Session classique** : perdue (tokens en mémoire, aucun cookie SSO créé par le grant `password`). L'utilisateur doit se reconnecter.

Si ce comportement est jugé inacceptable, l'option est de stocker le refresh token dans `sessionStorage`. Elle expose le token à toute faille XSS et n'est donc **pas retenue par défaut** ; elle exige une décision explicite et une CSP stricte.

### 6.5 Parcours E — Déconnexion

- **Session Google** : `keycloak.logout({ redirectUri: origin + '/login' })`.
- **Session classique** : appel `POST /protocol/openid-connect/logout` avec `client_id` et `refresh_token` pour révoquer la session côté serveur, puis effacement des tokens en mémoire.

## 7. Spécification technique : service d'authentification

| Fonction | Rôle |
| --- | --- |
| `initAuth()` | Initialise `keycloak-js` (traite le retour de Google, restaure le SSO) ; ne rejette jamais |
| `loginWithPassword(email, password)` | Connexion classique ; lève une `AuthError` typée en cas d'échec |
| `loginWithGoogle(redirectPath?)` | Redirige vers Google via `kc_idp_hint=google` |
| `isAuthenticated()` | Vrai si une session Google ou classique existe |
| `getAccessToken()` | Retourne un token valide (renouvelé si besoin) ; lève une erreur si la session est perdue |
| `logout()` | Déconnecte selon le type de session |

```ts
// src/auth/authService.ts
import Keycloak from 'keycloak-js';

const KC_URL = import.meta.env.VITE_KEYCLOAK_URL;
const REALM = import.meta.env.VITE_KEYCLOAK_REALM;
const CLIENT_ID = import.meta.env.VITE_KEYCLOAK_CLIENT_ID;
const OIDC = `${KC_URL}/realms/${REALM}/protocol/openid-connect`;

export const keycloak = new Keycloak({ url: KC_URL, realm: REALM, clientId: CLIENT_ID });

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_NOT_READY'
  | 'NETWORK'
  | 'UNKNOWN';

export class AuthError extends Error {
  constructor(public code: AuthErrorCode) {
    super(code);
  }
}

type Session = { access: string; refresh: string; expiresAt: number };
let session: Session | null = null; // en mémoire uniquement

async function tokenRequest(params: Record<string, string>): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${OIDC}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
    });
  } catch {
    throw new AuthError('NETWORK');
  }
  if (!res.ok) {
    if (res.status === 401) throw new AuthError('INVALID_CREDENTIALS');
    if (res.status === 400) throw new AuthError('ACCOUNT_NOT_READY');
    throw new AuthError('UNKNOWN');
  }
  const d = await res.json();
  session = {
    access: d.access_token,
    refresh: d.refresh_token,
    expiresAt: Date.now() + d.expires_in * 1000,
  };
}

// Initialisation unique, avant le rendu de l'application
export const initAuth = (): Promise<boolean> =>
  keycloak
    .init({
      onLoad: 'check-sso',
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
      pkceMethod: 'S256',
      checkLoginIframe: false,
    })
    .catch(() => false);

// Connexion classique depuis la vue ASPEN
export const loginWithPassword = (username: string, password: string) =>
  tokenRequest({ grant_type: 'password', username, password, scope: 'openid' });

// Connexion Google : saute l'écran Keycloak
export const loginWithGoogle = (redirectPath = '/') =>
  keycloak.login({
    idpHint: 'google',
    redirectUri: window.location.origin + redirectPath,
  });

export const isAuthenticated = () => keycloak.authenticated === true || session !== null;

export async function getAccessToken(): Promise<string | undefined> {
  if (keycloak.authenticated) {
    await keycloak.updateToken(30);
    return keycloak.token;
  }
  if (session) {
    if (session.expiresAt - Date.now() < 30_000) {
      try {
        await tokenRequest({ grant_type: 'refresh_token', refresh_token: session.refresh });
      } catch (e) {
        session = null;
        throw e;
      }
    }
    return session!.access;
  }
}

export async function logout(): Promise<void> {
  if (keycloak.authenticated) {
    await keycloak.logout({ redirectUri: `${window.location.origin}/login` });
    return;
  }
  if (session) {
    const refresh = session.refresh;
    session = null;
    try {
      await fetch(`${OIDC}/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: CLIENT_ID, refresh_token: refresh }),
      });
    } catch {
      /* la session locale est déjà effacée */
    }
  }
}
```

Initialisation avant le rendu :

```tsx
// src/main.tsx
import { initAuth } from './auth/authService';

initAuth().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
```

Cette initialisation unique avant le rendu évite le double appel de `keycloak.init()` en `StrictMode` et garantit que `isAuthenticated()` est fiable dès le premier rendu.

## 8. Vue de connexion

Règles d'interface :

- Un formulaire email / mot de passe et un bouton « Continuer avec Google » (séparés par un « ou »).
- Les boutons sont désactivés pendant la requête pour éviter les doubles envois.
- Un utilisateur déjà authentifié qui ouvre `/login` est redirigé vers `/`.
- Le message d'erreur ne distingue pas « email inconnu » de « mot de passe incorrect ».
- Le mot de passe n'est jamais journalisé ni conservé dans un état persistant.

```tsx
// src/pages/Login.tsx
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AuthError,
  isAuthenticated,
  loginWithGoogle,
  loginWithPassword,
} from '../auth/authService';

const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Identifiants incorrects.',
  ACCOUNT_NOT_READY: 'Votre compte ne permet pas la connexion pour le moment. Contactez un administrateur.',
  NETWORK: 'Serveur injoignable. Vérifiez votre connexion.',
  UNKNOWN: 'Erreur de connexion. Réessayez.',
};

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated()) return <Navigate to="/" replace />;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithPassword(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      const code = err instanceof AuthError ? err.code : 'UNKNOWN';
      setError(MESSAGES[code]);
    } finally {
      setPassword('');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      {/* champs et composants Aurora existants */}
      <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={loading}>Se connecter</button>
      <span>ou</span>
      <button type="button" disabled={loading} onClick={() => loginWithGoogle(from)}>
        Continuer avec Google
      </button>
    </form>
  );
}
```

## 9. Routes protégées et appels API

```tsx
// src/auth/PrivateRoute.tsx
import { Navigate, useLocation } from 'react-router-dom';
import { isAuthenticated } from './authService';

export default function PrivateRoute({ children }: { children: JSX.Element }) {
  const location = useLocation();
  return isAuthenticated()
    ? children
    : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}
```

```ts
// src/api/client.ts
import axios from 'axios';
import { getAccessToken } from '../auth/authService';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

api.interceptors.request.use(async cfg => {
  const token = await getAccessToken();
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) window.location.assign('/login');
    return Promise.reject(err);
  }
);
```

Les rôles, si nécessaires à l'affichage, se lisent dans `keycloak.tokenParsed?.realm_access?.roles` pour une session Google. Pour une session classique, décoder le payload de l'access token. L'autorisation réelle reste toujours vérifiée par les microservices.

## 10. Gestion des erreurs

| Situation | Réponse Keycloak | Code `AuthError` | Message affiché |
| --- | --- | --- | --- |
| Email ou mot de passe incorrect | 401 `invalid_grant` | `INVALID_CREDENTIALS` | Identifiants incorrects |
| Compte désactivé, action requise, compte non finalisé | 400 `invalid_grant` | `ACCOUNT_NOT_READY` | Contactez un administrateur |
| Compte verrouillé par la détection de force brute | 400/401 selon la configuration | `ACCOUNT_NOT_READY` ou `INVALID_CREDENTIALS` | Message générique |
| Keycloak injoignable ou CORS mal configuré | exception réseau | `NETWORK` | Serveur injoignable |
| Autre erreur | 5xx | `UNKNOWN` | Erreur de connexion |
| Compte Google : email absent ou refus de l'utilisateur | retour avec paramètre `error` | gérée par `initAuth` | Retour sur `/login` |
| Refresh token expiré | 400 `invalid_grant` | session effacée | Redirection vers `/login` |

Un compte créé via Google n'a pas de mot de passe : il ne peut pas utiliser le formulaire classique tant qu'un mot de passe n'a pas été défini côté Keycloak.

## 11. Exigences de sécurité

- Aucun token ni mot de passe dans `localStorage`, `sessionStorage`, les journaux ou l'URL.
- Aucun `client_secret` dans le frontend (client public) ; le secret Google n'existe que dans Keycloak.
- PKCE `S256` obligatoire pour le flux Google.
- Brute force detection activée (4.5).
- Redirect URIs précises (pas de `*` seul) et Web origins limités aux origines ASPEN.
- Content Security Policy en production : `connect-src` limité à l'API ASPEN et à Keycloak, `frame-ancestors` restreint.
- HTTPS obligatoire en production pour Keycloak et le frontend.
- Validation systématique du JWT (signature, `iss`, `aud`, expiration) côté microservices ; le frontend n'est jamais une source de confiance.
- Aucune différence de message entre « utilisateur inconnu » et « mot de passe incorrect ».

## 12. Critères d'acceptation

1. Un utilisateur avec un compte valide se connecte par email / mot de passe sans quitter ASPEN ni voir Keycloak.
2. Un mot de passe erroné affiche « Identifiants incorrects » sans rechargement de la page.
3. Le bouton Google mène directement à la page Google, sans écran Keycloak intermédiaire.
4. Après authentification Google, l'utilisateur est de retour dans ASPEN, authentifié, sur la page initialement demandée.
5. Une première connexion Google crée l'utilisateur dans le realm `aspen` sans page intermédiaire.
6. Les appels vers les trois microservices portent un Bearer token accepté par la validation JWT/JWKS.
7. Un token proche de l'expiration est renouvelé sans action de l'utilisateur.
8. La déconnexion supprime la session dans les deux modes et renvoie vers `/login` ; la session classique est révoquée côté Keycloak.
9. Une route protégée ouverte sans session redirige vers `/login`, puis revient sur la route après connexion.
10. Aucun token n'est présent dans les stockages du navigateur (vérifié dans les outils de développement).
11. Après plusieurs échecs, le compte est temporairement verrouillé (brute force detection).

## 13. Risques et points ouverts

| Point | Risque | Action |
| --- | --- | --- |
| Flux `password` (D1) | Déprécié, sans MFA, incompatible avec les actions requises | Valider avec l'encadrement et le guide de sécurité ; prévoir une migration vers PKCE |
| Session classique perdue au rechargement | Expérience dégradée | Accepter, ou décider du stockage `sessionStorage` du refresh token (6.4) |
| Liaison automatique de comptes | Prise de contrôle de compte si les emails ne sont pas vérifiés | Ne l'activer qu'avec Trust email et emails vérifiés (4.4) |
| Cookies tiers bloqués | `check-sso` silencieux inefficace | Même domaine parent pour Keycloak et le frontend |
| Dépendance à Google | Indisponibilité du service Google | Le mode classique reste disponible |
