/**
 * Normalisation de pagination (OI-6). Les trois backends ne renvoient pas la même
 * enveloppe :
 * - Identity / Security : `{ content, page, size, totalElements, totalPages }`
 * - Project Management   : enveloppe Spring avec `number/first/last` en plus
 * Certains endpoints peuvent aussi renvoyer un tableau brut ; `normalizePage`
 * ramène toutes ces formes vers un unique type `Page<T>`.
 *
 * Forme des champs « contrat à confirmer » avec l'OpenAPI (Q-04) : les clés
 * absentes sont dérivées des autres quand c'est possible, sans jamais inventer
 * de valeur métier.
 */
export interface Page<T> {
  items: T[];
  /** Index de page 0-based. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

/** Enveloppe brute acceptée en entrée, toutes variantes confondues. */
export interface RawPage<T> {
  content?: T[];
  page?: number;
  number?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
  first?: boolean;
  last?: boolean;
}

export function normalizePage<T>(raw: RawPage<T> | readonly T[] | null | undefined): Page<T> {
  if (Array.isArray(raw)) {
    const items = raw as T[];
    return {
      items,
      page: 0,
      size: items.length,
      totalElements: items.length,
      totalPages: 1,
      first: true,
      last: true,
    };
  }

  const source = (raw ?? {}) as RawPage<T>;
  const items = Array.isArray(source.content) ? source.content : [];
  const page =
    typeof source.page === 'number'
      ? source.page
      : typeof source.number === 'number'
        ? source.number
        : 0;
  const size = typeof source.size === 'number' ? source.size : items.length;
  const totalElements =
    typeof source.totalElements === 'number' ? source.totalElements : items.length;
  const totalPages =
    typeof source.totalPages === 'number'
      ? source.totalPages
      : size > 0
        ? Math.max(1, Math.ceil(totalElements / size))
        : 1;

  return {
    items,
    page,
    size,
    totalElements,
    totalPages,
    first: typeof source.first === 'boolean' ? source.first : page <= 0,
    last: typeof source.last === 'boolean' ? source.last : page >= totalPages - 1,
  };
}
