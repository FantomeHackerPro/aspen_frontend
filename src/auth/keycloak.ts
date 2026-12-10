import Keycloak from 'keycloak-js';

const issuerUrl = import.meta.env.VITE_OIDC_ISSUER_URL as string | undefined;
const clientId = import.meta.env.VITE_OIDC_CLIENT_ID as string | undefined;
const realmOverride = import.meta.env.VITE_OIDC_REALM as string | undefined;

// VITE_DISABLE_AUTH=true permet de développer l'UI sans Keycloak (à ne jamais activer en production).
export const oidcEnabled =
  Boolean(issuerUrl && clientId) && import.meta.env.VITE_DISABLE_AUTH !== 'true';

function parseIssuer(issuer: string): { url: string; realm: string } {
  const match = issuer.match(/^(.*)\/realms\/([^/]+)\/?$/);
  if (match) {
    return { url: match[1], realm: match[2] };
  }
  return { url: issuer, realm: realmOverride ?? 'aspen' };
}

const oidcConfig = (() => {
  if (!issuerUrl || !clientId) return null;
  const { url, realm } = parseIssuer(issuerUrl);
  return { url, realm: realmOverride ?? realm, clientId };
})();

export const keycloak: Keycloak | null = oidcConfig ? new Keycloak(oidcConfig) : null;

// Base des endpoints OIDC du realm, ex. http://localhost:8080/realms/aspen/protocol/openid-connect
// (utilisée par la connexion classique, PRD-KC §6.1/§6.5).
export const oidcBaseUrl = (): string | null =>
  oidcConfig ? `${oidcConfig.url}/realms/${oidcConfig.realm}/protocol/openid-connect` : null;

export const oidcClientId: string | null = oidcConfig?.clientId ?? null;

export const oidcRedirectUri = () =>
  (import.meta.env.VITE_OIDC_REDIRECT_URI as string | undefined) ||
  `${window.location.origin}/auth/callback`;

export const oidcPostLogoutRedirectUri = () =>
  (import.meta.env.VITE_OIDC_POST_LOGOUT_REDIRECT_URI as string | undefined) ||
  `${window.location.origin}/login`;
