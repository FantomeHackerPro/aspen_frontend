import { describe, expect, it } from 'vitest';
import { normalizePage } from './pagination';

describe('normalizePage', () => {
  it('normalise l’enveloppe Identity/Security (content/page)', () => {
    const page = normalizePage<number>({
      content: [1, 2, 3],
      page: 0,
      size: 3,
      totalElements: 7,
      totalPages: 3,
    });

    expect(page).toEqual({
      items: [1, 2, 3],
      page: 0,
      size: 3,
      totalElements: 7,
      totalPages: 3,
      first: true,
      last: false,
    });
  });

  it('normalise l’enveloppe Project Management (number/first/last)', () => {
    const page = normalizePage<number>({
      content: [4],
      number: 2,
      size: 1,
      totalElements: 3,
      totalPages: 3,
      first: false,
      last: true,
    });

    expect(page.page).toBe(2);
    expect(page.first).toBe(false);
    expect(page.last).toBe(true);
    expect(page.items).toEqual([4]);
  });

  it('accepte un tableau brut comme page unique', () => {
    const page = normalizePage(['a', 'b']);

    expect(page.items).toEqual(['a', 'b']);
    expect(page.page).toBe(0);
    expect(page.totalElements).toBe(2);
    expect(page.totalPages).toBe(1);
    expect(page.first).toBe(true);
    expect(page.last).toBe(true);
  });

  it('dérive totalPages et last quand ils sont absents', () => {
    const page = normalizePage<number>({ content: [1, 2], size: 2, totalElements: 5 });

    expect(page.totalPages).toBe(3);
    expect(page.page).toBe(0);
    expect(page.last).toBe(false);
  });

  it('renvoie une page vide pour une entrée nulle', () => {
    const page = normalizePage<number>(null);

    expect(page.items).toEqual([]);
    expect(page.totalElements).toBe(0);
    expect(page.totalPages).toBe(1);
    expect(page.first).toBe(true);
    expect(page.last).toBe(true);
  });
});
