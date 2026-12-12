import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { DataGrid, type GridColDef, type GridPaginationModel } from '@mui/x-data-grid';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type UserIdentity,
  type UserSession,
  identityConfigured,
  listUserSessionsForAdmin,
  revokeAllUserSessionsForAdmin,
  revokeUserSessionForAdmin,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import FeedbackState from 'components/common/FeedbackState';
import DataGridPagination from 'components/pagination/DataGridPagination';

const PAGE_SIZE_OPTIONS = [5, 10, 20];

const SESSION_STATUS_COLORS: Record<UserSession['status'], 'success' | 'default' | 'warning'> = {
  ACTIVE: 'success',
  EXPIRED: 'default',
  REVOKED: 'warning',
  UNKNOWN: 'default',
};

interface UserSessionsDialogProps {
  identity: UserIdentity | null;
  onClose: () => void;
  onRevoked: (message: string) => void;
}

const formatDateTime = (value: string | null | undefined) =>
  value ? dayjs(value).format('DD/MM/YYYY HH:mm') : '—';

// Supervision des sessions d'un compte (admin) : liste paginée, révocation
// unitaire ou globale. Chaque DELETE est confirmé par le backend (SEC-02).
const UserSessionsDialog = ({ identity, onClose, onRevoked }: UserSessionsDialogProps) => {
  const [pagination, setPagination] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 10,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => ({ page: pagination.page, size: pagination.pageSize }), [pagination]);

  const { state, reload } = useApiResource<Page<UserSession>>(
    () =>
      identity && identityConfigured
        ? listUserSessionsForAdmin(identity.id, query)
        : Promise.reject(new Error('unconfigured')),
    [identity?.id, query],
  );

  const handleRevoke = useCallback(
    async (sessionId: string) => {
      if (!identity) return;
      setBusy(sessionId);
      setError(null);
      try {
        await revokeUserSessionForAdmin(identity.id, sessionId);
        reload();
      } catch {
        setError('La session n’a pas pu être révoquée.');
      } finally {
        setBusy(null);
      }
    },
    [identity, reload],
  );

  const handleRevokeAll = useCallback(async () => {
    if (!identity) return;
    setBusy('all');
    setError(null);
    try {
      const result = await revokeAllUserSessionsForAdmin(identity.id);
      onRevoked(
        `Sessions révoquées pour ${identity.email}${
          typeof result.revokedCount === 'number' ? ` (${result.revokedCount})` : ''
        }.`,
      );
    } catch {
      setError('Les sessions n’ont pas pu être révoquées.');
      setBusy(null);
    }
  }, [identity, onRevoked]);

  const columns: GridColDef<UserSession>[] = useMemo(
    () => [
      {
        field: 'id',
        headerName: 'Session',
        minWidth: 180,
        flex: 1,
        renderCell: (params) => (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <span>{params.row.id.slice(0, 8)}…</span>
            {params.row.current ? <Chip size="small" label="Actuelle" color="info" /> : null}
          </Stack>
        ),
      },
      {
        field: 'status',
        headerName: 'Statut',
        width: 110,
        renderCell: (params) => (
          <Chip
            size="small"
            label={params.row.status}
            color={SESSION_STATUS_COLORS[params.row.status]}
            variant="outlined"
          />
        ),
      },
      {
        field: 'ipAddress',
        headerName: 'IP',
        width: 130,
        valueGetter: (_value, row) => row.ipAddress ?? '—',
      },
      {
        field: 'userAgent',
        headerName: 'Agent',
        minWidth: 180,
        flex: 1,
        valueGetter: (_value, row) => row.userAgent ?? '—',
      },
      {
        field: 'lastSeenAt',
        headerName: 'Dernière activité',
        width: 170,
        valueFormatter: (value: string | null) => formatDateTime(value),
      },
      {
        field: 'actions',
        headerName: '',
        width: 60,
        sortable: false,
        filterable: false,
        renderCell: (params) =>
          params.row.status === 'ACTIVE' ? (
            <IconButton
              size="small"
              aria-label="Révoquer la session"
              disabled={busy !== null}
              onClick={() => handleRevoke(params.row.id)}
            >
              <IconifyIcon icon="material-symbols:delete-outline" />
            </IconButton>
          ) : null,
      },
    ],
    [busy, handleRevoke],
  );

  const renderBody = () => {
    if (!identityConfigured || !identity) {
      return (
        <FeedbackState
          kind="info"
          title="Sessions indisponibles"
          description="Le service Identity n’est pas configuré ou aucun compte n’est sélectionné."
        />
      );
    }
    if (state.status === 'loading') {
      return (
        <Stack alignItems="center" sx={{ py: 6 }}>
          <CircularProgress />
        </Stack>
      );
    }
    if (state.status === 'error') {
      const errorState = state.error;
      if (errorState instanceof ApiError && errorState.isForbidden) {
        return (
          <FeedbackState
            kind="forbidden"
            title="Accès refusé"
            description="Vous n’avez pas les droits pour consulter ces sessions."
          />
        );
      }
      return (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="Les sessions n’ont pas pu être chargées."
          actionLabel="Réessayer"
          onAction={reload}
        />
      );
    }
    const page = state.data;
    if (page.items.length === 0) {
      return (
        <FeedbackState
          kind="empty"
          title="Aucune session"
          description="Ce compte n’a aucune session enregistrée."
        />
      );
    }
    return (
      <DataGrid
        rows={page.items}
        columns={columns}
        getRowId={(row) => row.id}
        paginationMode="server"
        rowCount={page.totalElements}
        paginationModel={pagination}
        onPaginationModelChange={setPagination}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        disableRowSelectionOnClick
        slots={{
          basePagination: (props) => <DataGridPagination showFullPagination {...props} />,
        }}
        sx={{ border: 'none' }}
      />
    );
  };

  const hasActiveSessions =
    state.status === 'ready' && state.data.items.some((session) => session.status === 'ACTIVE');

  return (
    <Dialog open={Boolean(identity)} onClose={busy ? undefined : onClose} maxWidth="lg" fullWidth>
      <DialogTitle>Sessions — {identity?.email ?? ''}</DialogTitle>
      <DialogContent dividers>
        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}
        <Box sx={{ minHeight: 320 }}>{renderBody()}</Box>
      </DialogContent>
      <DialogActions>
        <Typography variant="caption" sx={{ mr: 'auto', color: 'text.secondary' }}>
          {state.status === 'ready'
            ? `${state.data.totalElements} session${state.data.totalElements > 1 ? 's' : ''}`
            : ''}
        </Typography>
        <Button onClick={onClose} disabled={busy !== null}>
          Fermer
        </Button>
        <Button
          variant="outlined"
          color="error"
          onClick={handleRevokeAll}
          disabled={busy !== null || !hasActiveSessions}
        >
          {busy === 'all' ? 'Révocation…' : 'Révoquer toutes les sessions'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default UserSessionsDialog;
