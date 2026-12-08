// État UI non sensible (chemin de retour, drapeau "session expirée") conservé
// le temps de la redirection OIDC. sessionStorage est admis pour ce type de
// donnée (SEC-29) ; JAMAIS de token ni donnée personnelle ici (SEC-28/SEC-18).

const RETURN_TO_KEY = 'aspen.auth.returnTo';
const SESSION_EXPIRED_KEY = 'aspen.auth.sessionExpired';

export const setAuthReturnTo = (path: string) => {
  sessionStorage.setItem(RETURN_TO_KEY, path);
};

// Lit et efface le chemin de retour (usage unique).
export const consumeAuthReturnTo = (): string | null => {
  const value = sessionStorage.getItem(RETURN_TO_KEY);
  sessionStorage.removeItem(RETURN_TO_KEY);
  return value;
};

export const clearAuthReturnTo = () => {
  sessionStorage.removeItem(RETURN_TO_KEY);
};

export const markSessionExpired = () => {
  sessionStorage.setItem(SESSION_EXPIRED_KEY, '1');
};

export const consumeSessionExpired = (): boolean => {
  const expired = sessionStorage.getItem(SESSION_EXPIRED_KEY) === '1';
  sessionStorage.removeItem(SESSION_EXPIRED_KEY);
  return expired;
};
