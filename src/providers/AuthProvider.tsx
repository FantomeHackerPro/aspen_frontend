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
import type { KeycloakTokenParsed } from 'keycloak-js';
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
  login: () => void;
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

function toAuthUser(parsed: KeycloakTokenParsed | undefined): AuthUser | null {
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

    kc.init({
      onLoad: 'check-sso',
      pkceMethod: 'S256',
      checkLoginIframe: false,
      silentCheckSsoFallback: false,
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
      markSessionExpired();
      void keycloak?.login({ redirectUri: oidcRedirectUri() });
    });
  }, [getAccessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, accountStatus, login, logout, getAccessToken }),
    [status, user, accountStatus, login, logout, getAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
