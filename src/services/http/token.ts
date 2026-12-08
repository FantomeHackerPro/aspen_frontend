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

export const setUnauthorizedHandler = (handler: UnauthorizedHandler) => {
  unauthorizedHandler = handler;
};

export const notifyUnauthorized = () => {
  unauthorizedHandler?.();
};
