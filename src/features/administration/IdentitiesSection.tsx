import type { MouseEvent } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  IconButton,
  Menu,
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
  type AccountLifecycleStatus,
  type AdminIdentityListQuery,
  type UserIdentity,
  identityConfigured,
  listAdminIdentities,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import FeedbackState from 'components/common/FeedbackState';
import DataGridPagination from 'components/pagination/DataGridPagination';
import LifecycleActionDialog, { type LifecycleAction } from './LifecycleActionDialog';
import UserSessionsDialog from './UserSessionsDialog';

const SORTABLE_FIELDS = new Set(['email', 'lastName', 'status', 'createdAt']);
const PAGE_SIZE_OPTIONS = [10, 20, 50];
const EMAIL_DEBOUNCE_MS = 400;

export const ACCOUNT_STATUS_LABELS: Record<AccountLifecycleStatus, string> = {
  PENDING_VERIFICATION: 'En attente de vérification',
  ACTIVE: 'Actif',
  SUSPENDED: 'Suspendu',
  DISABLED: 'Désactivé',
  DELETED: 'Supprimé',
  ANONYMIZED: 'Anonymisé',
};

const STATUS_COLORS: Record<
  AccountLifecycleStatus,
  'default' | 'success' | 'warning' | 'error' | 'info'
> = {
  PENDING_VERIFICATION: 'info',
  ACTIVE: 'success',
  SUSPENDED: 'warning',
  DISABLED: 'error',
  DELETED: 'default',
  ANONYMIZED: 'default',
};

const LIFECYCLE_ACTIONS: readonly LifecycleAction[] = [
  'suspend',
  'reactivate',
  'disable',
  'softDelete',
];

const parsePositiveInt = (value: string | null, fallback: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

const ACTION_LABELS: Record<LifecycleAction, string> = {
  suspend: 'Suspendre',
  reactivate: 'Réactiver',
  disable: 'Désactiver',
  softDelete: 'Supprimer (logique)',
};

// Section « Identités » de l'administration : liste administrative paginée et
// filtrable, actions de cycle de vie et supervision des sessions.
// État partageable dans l'URL (BP-21/28) : ?page=&size=&sort=&status=&email=.
const IdentitiesSection = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [menuRow, setMenuRow] = useState<UserIdentity | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    identity: UserIdentity;
    action: LifecycleAction;
  } | null>(null);
  const [sessionsTarget, setSessionsTarget] = useState<UserIdentity | null>(null);
  const [emailDraft, setEmailDraft] = useState(searchParams.get('email') ?? '');
  const [feedback, setFeedback] = useState<string | null>(null);

  const pagination: GridPaginationModel = useMemo(
    () => ({
      page: parsePositiveInt(searchParams.get('page'), 0),
      pageSize: parsePositiveInt(searchParams.get('size'), 20) || 20,
    }),
    [searchParams],
  );
  const sortModel: GridSortModel = useMemo(() => {
    const raw = searchParams.get('sort');
    if (!raw) return [];
    const [field, direction] = raw.split(',');
    if (!SORTABLE_FIELDS.has(field) || (direction !== 'asc' && direction !== 'desc')) return [];
    return [{ field, sort: direction }];
  }, [searchParams]);
  const statusFilter = searchParams.get('status') ?? '';
  const emailFilter = searchParams.get('email') ?? '';

  const query: AdminIdentityListQuery = useMemo(() => {
    const sort = sortModel[0];
    return {
      page: pagination.page,
      size: pagination.pageSize,
      sort: sort ? `${sort.field},${sort.sort}` : undefined,
      status: (statusFilter || undefined) as AccountLifecycleStatus | undefined,
      email: emailFilter || undefined,
    };
  }, [pagination, sortModel, statusFilter, emailFilter]);

  const { state, reload } = useApiResource<Page<UserIdentity>>(
    () =>
      identityConfigured ? listAdminIdentities(query) : Promise.reject(new Error('unconfigured')),
    [query],
  );

  const updateParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(updates)) {
            if (value === undefined || value === '') next.delete(key);
            else next.set(key, value);
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handlePaginationChange = useCallback(
    (model: GridPaginationModel) => {
      updateParams({
        page: model.page > 0 ? String(model.page) : undefined,
        size: model.pageSize !== 20 ? String(model.pageSize) : undefined,
      });
    },
    [updateParams],
  );

  const handleSortChange = useCallback(
    (model: GridSortModel) => {
      const sort = model[0];
      updateParams({
        sort: sort && SORTABLE_FIELDS.has(sort.field) ? `${sort.field},${sort.sort}` : undefined,
        page: undefined,
      });
    },
    [updateParams],
  );

  // Debounce du filtre e-mail pour éviter une requête par frappe (BP-21).
  const handleEmailChange = useCallback(
    (value: string) => {
      setEmailDraft(value);
      window.setTimeout(
        () => updateParams({ email: value || undefined, page: undefined }),
        EMAIL_DEBOUNCE_MS,
      );
    },
    [updateParams],
  );

  const openMenu = (event: MouseEvent<HTMLElement>, row: UserIdentity) => {
    setMenuAnchor(event.currentTarget);
    setMenuRow(row);
  };

  const columns: GridColDef<UserIdentity>[] = useMemo(
    () => [
      {
        field: 'email',
        headerName: 'E-mail',
        minWidth: 220,
        flex: 1,
        renderCell: (params) => (
          <Stack direction="row" spacing={0.5} alignItems="center">
            <span>{params.row.email}</span>
            {params.row.pendingEmail ? (
              <Chip size="small" label={`→ ${params.row.pendingEmail}`} variant="outlined" />
            ) : null}
          </Stack>
        ),
      },
      {
        field: 'lastName',
        headerName: 'Nom',
        width: 160,
        valueGetter: (_value, row) =>
          [row.firstName, row.lastName].filter(Boolean).join(' ') || '—',
      },
      {
        field: 'status',
        headerName: 'Statut',
        width: 190,
        renderCell: (params) => (
          <Chip
            size="small"
            label={ACCOUNT_STATUS_LABELS[params.row.status]}
            color={STATUS_COLORS[params.row.status]}
            variant="outlined"
          />
        ),
      },
      {
        field: 'accountType',
        headerName: 'Type',
        width: 110,
        renderCell: (params) => (
          <Chip
            size="small"
            label={params.row.accountType === 'ADMIN' ? 'Admin' : 'Standard'}
            variant="outlined"
          />
        ),
      },
      {
        field: 'emailVerified',
        headerName: 'E-mail vérifié',
        width: 130,
        renderCell: (params) => (params.row.emailVerified ? 'Oui' : 'Non'),
      },
      {
        field: 'createdAt',
        headerName: 'Créé le',
        width: 150,
        valueFormatter: (value: string) => dayjs(value).format('DD/MM/YYYY'),
      },
      {
        field: 'actions',
        headerName: '',
        width: 60,
        sortable: false,
        filterable: false,
        renderCell: (params) => (
          <IconButton
            size="small"
            aria-label={`Actions pour ${params.row.email}`}
            onClick={(event) => openMenu(event, params.row)}
          >
            <IconifyIcon icon="material-symbols:more-vert" />
          </IconButton>
        ),
      },
    ],
    [],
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
            description="Vous n’avez pas les droits d’administration."
          />
        );
      }
      return (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="La liste des identités n’a pas pu être chargée. Réessayez."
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
          title="Aucune identité"
          description="Aucun compte ne correspond aux filtres sélectionnés."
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
        paginationModel={pagination}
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
          size="small"
          label="E-mail"
          value={emailDraft}
          onChange={(event) => handleEmailChange(event.target.value)}
          sx={{ minWidth: 260 }}
        />
        <TextField
          select
          size="small"
          label="Statut"
          value={statusFilter}
          onChange={(event) =>
            updateParams({ status: event.target.value || undefined, page: undefined })
          }
          sx={{ minWidth: 220 }}
        >
          <MenuItem value="">Tous</MenuItem>
          {Object.entries(ACCOUNT_STATUS_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {feedback ? (
        <Alert severity="success" onClose={() => setFeedback(null)}>
          {feedback}
        </Alert>
      ) : null}
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {state.status === 'ready'
          ? `${state.data.totalElements} identité${state.data.totalElements > 1 ? 's' : ''}`
          : ' '}
      </Typography>
      <Box sx={{ flex: 1, minHeight: 320 }}>{renderBody()}</Box>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor && menuRow)}
        onClose={() => setMenuAnchor(null)}
      >
        <MenuItem
          onClick={() => {
            if (menuRow) setSessionsTarget(menuRow);
            setMenuAnchor(null);
          }}
        >
          Sessions
        </MenuItem>
        {LIFECYCLE_ACTIONS.map((action) => (
          <MenuItem
            key={action}
            onClick={() => {
              if (menuRow) setActionTarget({ identity: menuRow, action });
              setMenuAnchor(null);
            }}
          >
            {ACTION_LABELS[action]}
          </MenuItem>
        ))}
      </Menu>

      <LifecycleActionDialog
        target={actionTarget}
        onClose={() => setActionTarget(null)}
        onDone={(message) => {
          setActionTarget(null);
          setFeedback(message);
          reload();
        }}
      />
      <UserSessionsDialog
        identity={sessionsTarget}
        onClose={() => setSessionsTarget(null)}
        onRevoked={(message) => {
          setSessionsTarget(null);
          setFeedback(message);
        }}
      />
    </Stack>
  );
};

export default IdentitiesSection;
