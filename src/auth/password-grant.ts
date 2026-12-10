import { oidcBaseUrl, oidcClientId } from 'auth/keycloak';
import { AuthError } from 'auth/types';

// Connexion classique ASPEN via Direct Access Grants (PRD-KC D1/§6.1).
// Les tokens restent en mémoire : ce module ne persiste rien (D4, SEC-18/28).
// `keycloak-js` ne gère pas le grant `password`, d'où ces appels `fetch` directs (D3).

const DEFAULT_TIMEOUT_MS = 30_000;
// Même scope que le flux Google (décision C5) : nécessaire pour afficher nom/email.
const CLASSIC_SCOPE = 'openid profile email';

export interface AccessTokenClaims {
  sub?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  realm_access?: { roles?: string[] };
}

export interface ClassicSession {
  accessToken: string;
  refreshToken: string;
  /** Expiration de l'access token (epoch ms). */
  expiresAt: number;
  claims: AccessTokenClaims;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

function resolveConfig(): { base: string; clientId: string } | null {
  const base = oidcBaseUrl();
  const clientId = oidcClientId;
  return base && clientId ? { base, clientId } : null;
}

// Décodage best-effort du payload JWT pour l'affichage uniquement — jamais une
// source d'autorisation (SEC : le JWT client est lisible mais non fiable).
function decodeBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

export function decodeAccessTokenClaims(accessToken: string): AccessTokenClaims {
  const payload = accessToken.split('.')[1];
  if (!payload) return {};
  try {
    return JSON.parse(decodeBase64Url(payload)) as AccessTokenClaims;
  } catch {
    return {};
  }
}

// Validation à l'exécution de la réponse Keycloak (frontière API, règle AGENTS 5).
function parseTokenResponse(value: unknown): TokenResponse {
  if (typeof value !== 'object' || value === null) throw new AuthError('UNKNOWN');
  const record = value as Record<string, unknown>;
  if (typeof record.access_token !== 'string' || typeof record.expires_in !== 'number') {
    throw new AuthError('UNKNOWN');
  }
  return {
    access_token: record.access_token,
    refresh_token: typeof record.refresh_token === 'string' ? record.refresh_token : undefined,
    expires_in: record.expires_in,
  };
}

async function tokenRequest(
  params: Record<string, string>,
  previousRefreshToken?: string,
): Promise<ClassicSession> {
  const config = resolveConfig();
  if (!config) throw new AuthError('UNKNOWN');

  let response: Response;
  try {
    response = await fetch(`${config.base}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: config.clientId, ...params }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  } catch {
    throw new AuthError('NETWORK');
  }

  if (!response.ok) {
    // 401 → identifiants invalides ; 400 → compte inutilisable (désactivé, action
    // requise, verrouillage brute force) (PRD-KC §10).
    if (response.status === 401) throw new AuthError('INVALID_CREDENTIALS');
    if (response.status === 400) throw new AuthError('ACCOUNT_NOT_READY');
    throw new AuthError('UNKNOWN');
  }

  const data = parseTokenResponse(await response.json().catch(() => undefined));
  const refreshToken = data.refresh_token ?? previousRefreshToken;
  if (!refreshToken) throw new AuthError('UNKNOWN');

  return {
    accessToken: data.access_token,
    refreshToken,
    expiresAt: Date.now() + data.expires_in * 1000,
    claims: decodeAccessTokenClaims(data.access_token),
  };
}

export const requestPasswordToken = (username: string, password: string): Promise<ClassicSession> =>
  tokenRequest({ grant_type: 'password', username, password, scope: CLASSIC_SCOPE });

export const refreshPasswordToken = (refreshToken: string): Promise<ClassicSession> =>
  tokenRequest({ grant_type: 'refresh_token', refresh_token: refreshToken }, refreshToken);

// Révocation serveur best-effort : la session locale est déjà effacée côté appelant
// (PRD-KC §6.5). Aucune erreur propagée.
export async function revokePasswordSession(refreshToken: string): Promise<void> {
  const config = resolveConfig();
  if (!config) return;
  try {
    await fetch(`${config.base}/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: config.clientId, refresh_token: refreshToken }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  } catch {
    // Ignoré volontairement : la déconnexion locale prime.
  }
}
