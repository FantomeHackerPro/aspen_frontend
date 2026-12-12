import { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  DataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridSortModel,
} from '@mui/x-data-grid';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type AccountOperation,
  type AccountOperationStatus,
  type AdminOperationListQuery,
  identityConfigured,
  listAccountOperations,
  retryAccountOperation,
} from 'services/identity/client';
import FeedbackState from 'components/common/FeedbackState';
import DataGridPagination from 'components/pagination/DataGridPagination';

const SORTABLE_FIELDS = new Set(['createdAt', 'updatedAt', 'operationType', 'status']);
const PAGE_SIZE_OPTIONS = [10, 20, 50];

const OPERATION_STATUS_LABELS: Record<AccountOperationStatus, string> = {
  PENDING: 'En attente',
  PROCESSING: 'En cours',
  COMPLETED: 'Terminée',
  FAILED: 'Échouée',
  CANCELLED: 'Annulée',
};

const OPERATION_STATUS_COLORS: Record<
  AccountOperationStatus,
  'default' | 'info' | 'success' | 'error' | 'warning'
> = {
  PENDING: 'info',
  PROCESSING: 'info',
  COMPLETED: 'success',
  FAILED: 'error',
  CANCELLED: 'warning',
};

const OPERATION_TYPE_LABELS: Record<string, string> = {
  CREATE_IDENTITY: 'Création d’identité',
  LINK_KEYCLOAK: 'Liaison Keycloak',
  VERIFY_EMAIL_SYNC: 'Vérification e-mail',
  CHANGE_EMAIL: 'Changement d’e-mail',
  REVOKE_SESSIONS: 'Révocation de sessions',
  DISABLE_KEYCLOAK: 'Désactivation Keycloak',
  ENABLE_KEYCLOAK: 'Activation Keycloak',
  FILE_UPLOAD_INIT: 'Initialisation upload',
  FILE_DELETE: 'Suppression fichier',
};

// Section « Opérations de compte » : journal des opérations interservices
// (provisioning Keycloak, changements d'e-mail…) avec relance des échecs.
// Pagination/tri/filtres en état local : les paramètres d'URL sont déjà
// partagés par l'onglet « Identités » et ne doivent pas collisionner (BP-21).
const OperationsSection = () => {
  const [pagination, setPagination] = useState({ page: 0, pageSize: 20 });
  const [sortModel, setSortModel] = useState<GridSortModel>([{ field: 'createdAt', sort: 'desc' }]);
  const [statusFilter, setStatusFilter] = useState('');
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [retrying, setRetrying] = useState<string | null>(null);

  const query: AdminOperationListQuery = useMemo(() => {
    const sort = sortModel[0];
    return {
      page: pagination.page,
      size: pagination.pageSize,
      sort: sort ? `${sort.field},${sort.sort}` : undefined,
      status: (statusFilter || undefined) as AccountOperationStatus | undefined,
    };
  }, [pagination, sortModel, statusFilter]);

  const { state, reload } = useApiResource<Page<AccountOperation>>(
    () =>
      identityConfigured ? listAccountOperations(query) : Promise.reject(new Error('unconfigured')),
    [query],
  );

  const handlePaginationChange = useCallback((model: GridPaginationModel) => {
    setPagination({ page: model.page, pageSize: model.pageSize });
  }, []);

  const handleSortChange = useCallback((model: GridSortModel) => {
    setSortModel(
      model[0] && SORTABLE_FIELDS.has(model[0].field)
        ? [{ field: model[0].field, sort: model[0].sort ?? 'asc' }]
        : [],
    );
    setPagination((current) => ({ ...current, page: 0 }));
  }, []);

  const handleRetry = useCallback(
    async (operation: AccountOperation) => {
      setRetrying(operation.id);
      setFeedback(null);
      try {
        await retryAccountOperation(operation.id);
        setFeedback({ severity: 'success', text: 'L’opération a été remise en file.' });
        reload();
      } catch (err) {
        setFeedback({
          severity: 'error',
          text:
            err instanceof ApiError && err.isForbidden
              ? 'Vous n’avez pas les droits pour relancer cette opération.'
              : 'La relance n’a pas pu être effectuée. Réessayez.',
        });
      } finally {
        setRetrying(null);
      }
    },
    [reload],
  );

  const columns: GridColDef<AccountOperation>[] = useMemo(
    () => [
      {
        field: 'operationType',
        headerName: 'Opération',
        minWidth: 190,
        flex: 1,
        valueGetter: (_value, row) =>
          (row.operationType && OPERATION_TYPE_LABELS[row.operationType]) ||
          row.operationType ||
          '—',
      },
      {
        field: 'status',
        headerName: 'Statut',
        width: 120,
        renderCell: (params) => (
          <Chip
            size="small"
            label={OPERATION_STATUS_LABELS[params.row.status] ?? params.row.status}
            color={OPERATION_STATUS_COLORS[params.row.status] ?? 'default'}
            variant="outlined"
          />
        ),
      },
      {
        field: 'targetSystem',
        headerName: 'Système cible',
        width: 140,
        valueGetter: (_value, row) => row.targetSystem ?? '—',
      },
      {
        field: 'attemptCount',
        headerName: 'Tentatives',
        width: 110,
        valueGetter: (_value, row) => row.attemptCount ?? 0,
      },
      {
        field: 'lastErrorMessage',
        headerName: 'Dernière erreur',
        minWidth: 200,
        flex: 1,
        valueGetter: (_value, row) => row.lastErrorMessage ?? row.lastErrorCode ?? '—',
      },
      {
        field: 'createdAt',
        headerName: 'Créée le',
        width: 160,
        valueFormatter: (value: string) => dayjs(value).format('DD/MM/YYYY HH:mm'),
      },
      {
        field: 'actions',
        headerName: '',
        width: 110,
        sortable: false,
        filterable: false,
        renderCell: (params) =>
          params.row.status === 'FAILED' ? (
            <Button
              size="small"
              variant="outlined"
              disabled={retrying !== null}
              onClick={() => handleRetry(params.row)}
            >
              {retrying === params.row.id ? '…' : 'Relancer'}
            </Button>
          ) : null,
      },
    ],
    [handleRetry, retrying],
  );

  const renderBody = () => {
    if (!identityConfigured) {
      return (
        <FeedbackState
          kind="info"
          title="Service identité non configuré"
          description="L’API Identity n’est pas configurée pour cet environnement."
        />
      );
    }
    if (state.status === 'loading') {
      return (
        <Stack alignItems="center" sx={{ py: 10 }}>
          <CircularProgress />
        </Stack>
      );
    }
    if (state.status === 'error') {
      const error = state.error;
      if (error instanceof ApiError && error.isForbidden) {
        return (
          <FeedbackState
            kind="forbidden"
            title="Accès refusé"
            description="Vous n’avez pas les droits de supervision des opérations."
          />
        );
      }
      return (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="Les opérations n’ont pas pu être chargées. Réessayez."
          actionLabel="Réessayer"
          onAction={reload}
        />
      );
    }
    const page = state.data;
    if (page.items.length === 0 && page.page === 0) {
      return (
        <FeedbackState
          kind="empty"
          title="Aucune opération"
          description="Aucune opération de compte ne correspond aux filtres."
        />
      );
    }
    return (
      <DataGrid
        rows={page.items}
        columns={columns}
        getRowId={(row) => row.id}
        paginationMode="server"
        sortingMode="server"
        rowCount={page.totalElements}
        paginationModel={{ page: pagination.page, pageSize: pagination.pageSize }}
        onPaginationModelChange={handlePaginationChange}
        sortModel={sortModel}
        onSortModelChange={handleSortChange}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        disableRowSelectionOnClick
        slots={{
          basePagination: (props) => <DataGridPagination showFullPagination {...props} />,
        }}
        sx={{ border: 'none' }}
      />
    );
  };

  return (
    <Stack direction="column" height={1} spacing={2}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
        <TextField
          select
          size="small"
          label="Statut"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPagination((current) => ({ ...current, page: 0 }));
          }}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="">Tous</MenuItem>
          {Object.entries(OPERATION_STATUS_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {feedback ? (
        <Stack>
          <Typography
            variant="body2"
            color={feedback.severity === 'success' ? 'success.main' : 'error.main'}
          >
            {feedback.text}
          </Typography>
        </Stack>
      ) : null}
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {state.status === 'ready'
          ? `${state.data.totalElements} opération${state.data.totalElements > 1 ? 's' : ''}`
          : ' '}
      </Typography>
      <Box sx={{ flex: 1, minHeight: 320 }}>{renderBody()}</Box>
    </Stack>
  );
};

export default OperationsSection;
