// Registre du fournisseur de token : AuthProvider l'enregistre au montage.
// Le client HTTP ne dépend pas du contexte React (PRD §9.1 : Bearer Keycloak).

type AccessTokenProvider = () => Promise<string | null>;

let accessTokenProvider: AccessTokenProvider | null = null;

export const setAccessTokenProvider = (provider: AccessTokenProvider) => {
  accessTokenProvider = provider;
};

export const getAccessToken = (): Promise<string | null> =>
  accessTokenProvider ? accessTokenProvider() : Promise.resolve(null);

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
// Anti-doublon : une seule réaction par « rafale » de 401 (FE-BE-008). Sans ce
// verrou, plusieurs requêtes simultanées déclencheraient plusieurs redirections.
let unauthorizedNotified = false;

export const setUnauthorizedHandler = (handler: UnauthorizedHandler) => {
  unauthorizedHandler = handler;
  unauthorizedNotified = false;
};

export const notifyUnauthorized = () => {
  if (unauthorizedNotified) return;
  unauthorizedNotified = true;
  unauthorizedHandler?.();
};

/** Réinitialise le verrou anti-doublon (après une reconnexion réussie, par ex.). */
export const resetUnauthorizedState = () => {
  unauthorizedNotified = false;
};
