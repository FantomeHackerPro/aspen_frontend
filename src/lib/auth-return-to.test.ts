import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAuthReturnTo,
  consumeAuthReturnTo,
  consumeSessionExpired,
  markSessionExpired,
  setAuthReturnTo,
} from './auth-return-to';

describe('auth-return-to', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('consumeAuthReturnTo lit puis efface le chemin (usage unique)', () => {
    setAuthReturnTo('/app/projects/42?tab=plan');
    expect(consumeAuthReturnTo()).toBe('/app/projects/42?tab=plan');
    expect(consumeAuthReturnTo()).toBeNull();
  });

  it('clearAuthReturnTo supprime le chemin sans le retourner', () => {
    setAuthReturnTo('/app');
    clearAuthReturnTo();
    expect(consumeAuthReturnTo()).toBeNull();
  });

  it('consumeSessionExpired est vrai une seule fois après markSessionExpired', () => {
    expect(consumeSessionExpired()).toBe(false);
    markSessionExpired();
    expect(consumeSessionExpired()).toBe(true);
    expect(consumeSessionExpired()).toBe(false);
  });
});
