import { useCallback, useEffect, useRef, useState } from 'react';

export type ApiResourceState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: T };

interface UseApiResourceResult<T> {
  state: ApiResourceState<T>;
  reload: () => void;
}

/**
 * Exécute un appel API déclaratif : gère loading / error / ready et ignore les
 * réponses arrivées après un changement de dépendances ou un démontage
 * (évite les mises à jour d'état sur un composant mort).
 * `fetcher` doit être stable via `useCallback` ou dépendre des mêmes `deps`.
 */
export function useApiResource<T>(
  fetcher: () => Promise<T>,
  deps: readonly unknown[],
): UseApiResourceResult<T> {
  const [state, setState] = useState<ApiResourceState<T>>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    fetcherRef
      .current()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', error });
      });
    return () => {
      cancelled = true;
    };
    // `deps` est volontairement listé par l'appelant ; reloadToken force le rechargement.
  }, [...deps, reloadToken]);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  return { state, reload };
}
