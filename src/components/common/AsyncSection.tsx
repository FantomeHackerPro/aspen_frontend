import { ReactNode } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import type { ApiResourceState } from 'hooks/useApiResource';
import { ApiError } from 'services/http';

interface AsyncSectionProps<T> {
  state: ApiResourceState<T>;
  emptyText: string;
  forbiddenText: string;
  errorText: string;
  onRetry: () => void;
  /** Rend le contenu quand des données sont disponibles (même vides). */
  children: (data: T) => ReactNode;
  /** État vide personnalisé (défaut : `emptyText`). */
  isEmpty?: (data: T) => boolean;
}

/**
 * Bascule loading / forbidden / error / empty / contenu pour une section
 * adossée à `useApiResource` — états explicites exigés par AUR-022.
 */
export function AsyncSection<T>({
  state,
  emptyText,
  forbiddenText,
  errorText,
  onRetry,
  children,
  isEmpty,
}: AsyncSectionProps<T>) {
  if (state.status === 'loading') {
    return (
      <Stack alignItems="center" sx={{ py: 6 }}>
        <CircularProgress size={28} />
      </Stack>
    );
  }
  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.isForbidden) {
      return <Alert severity="warning">{forbiddenText}</Alert>;
    }
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={onRetry}>
            Réessayer
          </Button>
        }
      >
        {errorText}
      </Alert>
    );
  }
  if (isEmpty?.(state.data) ?? isEmptyList(state.data)) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {emptyText}
      </Typography>
    );
  }
  return <>{children(state.data)}</>;
}

/** Détecte « liste vide » pour `Page<T>` et tableaux simples. */
function isEmptyList(data: unknown): boolean {
  if (Array.isArray(data)) return data.length === 0;
  if (data && typeof data === 'object' && 'items' in data) {
    const items = (data as { items?: unknown }).items;
    return Array.isArray(items) && items.length === 0;
  }
  return false;
}
