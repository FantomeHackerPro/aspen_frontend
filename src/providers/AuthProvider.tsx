import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PropsWithChildren } from 'react';
import { type AccountStatus, fetchAccountStatus } from 'auth/account';
import { keycloak, oidcEnabled, oidcPostLogoutRedirectUri, oidcRedirectUri } from 'auth/keycloak';
import type { AuthStatus } from 'auth/types';
import { clearAuthReturnTo, markSessionExpired } from 'lib/auth-return-to';
import { setAccessTokenProvider, setUnauthorizedHandler } from 'services/http';

export type { AuthStatus } from 'auth/types';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email?: string;
  roles: string[];
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  accountStatus: AccountStatus;
  /** Connexion via la page Keycloak (Authorization Code + PKCE, AUR-011). */
  login: () => void;
  /** Connexion via un fournisseur d'identité brokéré par Keycloak (ex. « google », AUR-013). */
  loginWithIdp: (idpHint: string) => void;
  logout: () => void;
  getAccessToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
};

// Champs communs aux jetons Keycloak (SSO) et à la session classique : permet un
// mapping unique vers AuthUser quelle que soit la source d'authentification.
interface AuthClaims {
  sub?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  realm_access?: { roles?: string[] };
}

function toAuthUser(parsed: AuthClaims | undefined): AuthUser | null {
  if (!parsed?.sub) return null;
  const username = parsed.preferred_username ?? parsed.sub;
  return {
    id: parsed.sub,
    username,
    name: parsed.name ?? username,
    email: parsed.email,
    roles: parsed.realm_access?.roles ?? [],
  };
}

const AuthProvider = ({ children }: PropsWithChildren) => {
  const [status, setStatus] = useState<AuthStatus>(oidcEnabled ? 'loading' : 'unconfigured');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('unknown');
  const initialized = useRef(false);

  useEffect(() => {
    const kc = keycloak;
    if (!oidcEnabled || !kc || initialized.current) return;
    initialized.current = true;

    // Renouvellement silencieux : keycloak-js replanifie onTokenExpired à chaque
    // setToken, donc updateToken réarme la prochaine échéance (guide §5.3).
    kc.onTokenExpired = () => {
      void kc.updateToken(30).catch((error: unknown) => {
        console.error('Keycloak token renewal failed', error);
      });
    };

    kc.init({
      onLoad: 'check-sso',
      pkceMethod: 'S256',
      scope: 'openid profile email',
      checkLoginIframe: false,
      silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
    })
      .then(async (authenticated) => {
        if (!authenticated) {
          setStatus('unauthenticated');
          return;
        }
        setUser(toAuthUser(kc.tokenParsed));
        setStatus('authenticated');
        if (kc.token) {
          setAccountStatus(await fetchAccountStatus(kc.token));
        }
      })
      .catch((error: unknown) => {
        console.error('Keycloak init failed', error);
        setStatus('unauthenticated');
      });
  }, []);

  const login = useCallback(() => {
    void keycloak?.login({ redirectUri: oidcRedirectUri() });
  }, []);

  // Connexion via un IdP brokéré (ex. « google ») — Identity Brokering Keycloak (AUR-013, KC-F-012).
  const loginWithIdp = useCallback((idpHint: string) => {
    void keycloak?.login({ redirectUri: oidcRedirectUri(), idpHint });
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setAccountStatus('unknown');
    setStatus('unauthenticated');
    clearAuthReturnTo();
    void keycloak?.logout({ redirectUri: oidcPostLogoutRedirectUri() });
  }, []);

  const getAccessToken = useCallback(async () => {
    if (!keycloak) return null;
    try {
      if (keycloak.isTokenExpired(5)) {
        await keycloak.updateToken(30);
      }
      return keycloak.token ?? null;
    } catch {
      return null;
    }
  }, []);

  // Enregistre le provider de token et le handler 401 pour le client HTTP (PRD §9.1).
  useEffect(() => {
    setAccessTokenProvider(getAccessToken);
    setUnauthorizedHandler(() => {
      // Un seul parcours d'authentification (SSO OIDC) : un 401 déclenche une
      // reconnexion unique via Keycloak, sans boucle (FE-BE-008, guide §5.3).
      markSessionExpired();
      void keycloak?.login({ redirectUri: oidcRedirectUri() });
    });
  }, [getAccessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      accountStatus,
      login,
      loginWithIdp,
      logout,
      getAccessToken,
    }),
    [status, user, accountStatus, login, loginWithIdp, logout, getAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
