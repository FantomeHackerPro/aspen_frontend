export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unconfigured';

export type { AccountStatus } from './account';

// Erreurs d'authentification normalisées (PRD-KC §10). Le code reste interne :
// l'UI affiche un message générique sans distinguer « utilisateur inconnu » de
// « mot de passe incorrect » (règle AGENTS 14, SEC-40).
export type AuthErrorCode = 'INVALID_CREDENTIALS' | 'ACCOUNT_NOT_READY' | 'NETWORK' | 'UNKNOWN';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
    this.code = code;
  }
}
