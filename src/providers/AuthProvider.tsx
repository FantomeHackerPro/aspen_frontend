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
import {
  type ClassicSession,
  refreshPasswordToken,
  requestPasswordToken,
  revokePasswordSession,
} from 'auth/password-grant';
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
  /** Connexion classique email/mot de passe via Direct Access Grants (PRD-KC D1/§6.1). */
  loginWithPassword: (email: string, password: string) => Promise<void>;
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
  // Session classique (Direct Access Grants) gardée en mémoire uniquement (D4, SEC-18/28).
  // Une ref évite les fermetures périmées dans getAccessToken/logout.
  const classicSession = useRef<ClassicSession | null>(null);
  // Mode d'authentification actif : permet au handler 401 de distinguer une session
  // classique (retour formulaire) d'une session SSO (redirection Keycloak), même après
  // l'échec d'un refresh qui a purgé la session classique.
  const authMode = useRef<'sso' | 'classic' | null>(null);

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
        authMode.current = 'sso';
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

  // Connexion classique : le mot de passe est transmis à Keycloak puis oublié —
  // il n'est jamais conservé en état ni journalisé (règle AGENTS 3, SEC-40).
  const loginWithPassword = useCallback(async (email: string, password: string) => {
    const session = await requestPasswordToken(email, password);
    classicSession.current = session;
    authMode.current = 'classic';
    setUser(toAuthUser(session.claims));
    setStatus('authenticated');
    setAccountStatus(await fetchAccountStatus(session.accessToken));
  }, []);

  const logout = useCallback(() => {
    const session = classicSession.current;
    classicSession.current = null;
    authMode.current = null;
    setUser(null);
    setAccountStatus('unknown');
    setStatus('unauthenticated');
    clearAuthReturnTo();
    if (session) {
      // Session classique : révocation serveur best-effort, sans redirection SSO (PRD-KC §6.5).
      void revokePasswordSession(session.refreshToken);
      return;
    }
    void keycloak?.logout({ redirectUri: oidcPostLogoutRedirectUri() });
  }, []);

  const getAccessToken = useCallback(async () => {
    const session = classicSession.current;
    if (session) {
      // Refresh proactive si l'access token expire dans moins de 30 s (PRD-KC §6.3).
      if (session.expiresAt - Date.now() < 30_000) {
        try {
          const renewed = await refreshPasswordToken(session.refreshToken);
          classicSession.current = renewed;
          return renewed.accessToken;
        } catch {
          classicSession.current = null;
          return null;
        }
      }
      return session.accessToken;
    }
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
      markSessionExpired();
      const mode = authMode.current;
      authMode.current = null;
      classicSession.current = null;
      if (mode === 'classic') {
        // Session classique expirée : retour au formulaire, pas de redirection SSO Keycloak.
        setUser(null);
        setAccountStatus('unknown');
        setStatus('unauthenticated');
        return;
      }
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
      loginWithPassword,
      logout,
      getAccessToken,
    }),
    [status, user, accountStatus, login, loginWithIdp, loginWithPassword, logout, getAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
