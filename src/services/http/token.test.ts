import { describe, expect, it, vi } from 'vitest';
import {
  getAccessToken,
  notifyUnauthorized,
  resetUnauthorizedState,
  setAccessTokenProvider,
  setUnauthorizedHandler,
} from './token';

describe('token — fournisseur d’accès', () => {
  it('retourne null tant qu’aucun fournisseur n’est enregistré', async () => {
    vi.resetModules();
    const fresh = await import('./token');
    await expect(fresh.getAccessToken()).resolves.toBeNull();
  });

  it('délègue au fournisseur enregistré', async () => {
    setAccessTokenProvider(() => Promise.resolve('abc'));
    await expect(getAccessToken()).resolves.toBe('abc');
  });
});

describe('token — handler 401 (FE-BE-008)', () => {
  it('ne déclenche le handler qu’une fois par rafale de 401', () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    notifyUnauthorized();
    notifyUnauthorized();
    notifyUnauthorized();

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('autorise une nouvelle notification après réinitialisation', () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    notifyUnauthorized();
    resetUnauthorizedState();
    notifyUnauthorized();

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('réarme le verrou à chaque enregistrement de handler', () => {
    const first = vi.fn();
    setUnauthorizedHandler(first);
    notifyUnauthorized();

    const second = vi.fn();
    setUnauthorizedHandler(second);
    notifyUnauthorized();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
