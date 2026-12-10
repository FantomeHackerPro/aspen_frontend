/// <reference types="vite/client" />

// Variables publiques embarquées dans le bundle — aucun secret (AUR-NFR-003, PRD §9.2).
interface ImportMetaEnv {
  // Application
  readonly VITE_APP_VERSION?: string;
  readonly VITE_APP_PORT?: string;
  readonly VITE_BASENAME?: string;
  readonly VITE_ASSET_BASE_URL?: string;

  // Keycloak / OIDC (realm « aspen », client public)
  readonly VITE_OIDC_ISSUER_URL?: string;
  readonly VITE_OIDC_CLIENT_ID?: string;
  readonly VITE_OIDC_REALM?: string;
  readonly VITE_OIDC_REDIRECT_URI?: string;
  readonly VITE_OIDC_POST_LOGOUT_REDIRECT_URI?: string;
  readonly VITE_OIDC_GOOGLE_ENABLED?: string;
  readonly VITE_DISABLE_AUTH?: string;

  // APIs backend
  readonly VITE_IDENTITY_API_BASE_URL?: string;
  readonly VITE_SECURITY_API_BASE_URL?: string;
  readonly VITE_PROJECT_API_BASE_URL?: string;
}
