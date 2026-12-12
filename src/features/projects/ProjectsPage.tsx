import { useCallback, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import {
  DataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridSortModel,
} from '@mui/x-data-grid';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import paths from 'routes/paths';
import { ApiError, type Page } from 'services/http';
import {
  type ListQuery,
  type Project,
  type ProjectStatus,
  listProjects,
  projectManagementConfigured,
} from 'services/project-management/client';
import FeedbackState from 'components/common/FeedbackState';
import DataGridPagination from 'components/pagination/DataGridPagination';
import PageHeader from 'components/sections/user-table/PageHeader';
import ProjectFormDialog from './ProjectFormDialog';

// Champs triables côté serveur (allowlist — le `sort` PM est une chaîne `champ,asc|desc`).
const SORTABLE_FIELDS = new Set(['name', 'status', 'startDate', 'endDate', 'createdAt']);
const PAGE_SIZE_OPTIONS = [10, 20, 50];

const STATUS_COLORS: Record<ProjectStatus, 'default' | 'success' | 'warning'> = {
  DRAFT: 'default',
  ACTIVE: 'success',
  ARCHIVED: 'warning',
};

const parsePositiveInt = (value: string | null, fallback: number) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

const ProjectsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [dialogOpen, setDialogOpen] = useState(false);

  // État de liste partageable dans l'URL (BP-21/28) : ?page=&size=&sort=champ,asc|desc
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

  const query: ListQuery = useMemo(() => {
    const sort = sortModel[0];
    return {
      page: pagination.page,
      size: pagination.pageSize,
      sort: sort ? `${sort.field},${sort.sort}` : undefined,
    };
  }, [pagination, sortModel]);

  const { state, reload } = useApiResource<Page<Project>>(
    () =>
      projectManagementConfigured ? listProjects(query) : Promise.reject(new Error('unconfigured')),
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

  const columns: GridColDef<Project>[] = useMemo(
    () => [
      { field: 'name', headerName: 'Nom', minWidth: 200, flex: 1 },
      {
        field: 'status',
        headerName: 'Statut',
        width: 120,
        renderCell: (params) => (
          <Chip
            size="small"
            label={params.row.status}
            color={STATUS_COLORS[params.row.status]}
            variant="outlined"
          />
        ),
      },
      {
        field: 'startDate',
        headerName: 'Début',
        width: 140,
        valueFormatter: (value: string | null | undefined) =>
          value ? dayjs(value).format('DD/MM/YYYY') : '—',
      },
      {
        field: 'endDate',
        headerName: 'Fin',
        width: 140,
        valueFormatter: (value: string | null | undefined) =>
          value ? dayjs(value).format('DD/MM/YYYY') : '—',
      },
      {
        field: 'updatedAt',
        headerName: 'Mis à jour',
        width: 160,
        valueFormatter: (value: string) => dayjs(value).format('DD/MM/YYYY HH:mm'),
      },
    ],
    [],
  );

  const renderBody = () => {
    if (!projectManagementConfigured) {
      return (
        <FeedbackState
          kind="info"
          title="Service projets non configuré"
          description="L’API Project Management n’est pas configurée pour cet environnement."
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
            description="Vous n’avez pas les droits pour consulter les projets."
          />
        );
      }
      return (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="La liste des projets n’a pas pu être chargée. Réessayez."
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
          title="Aucun projet"
          description="Créez votre premier projet pour commencer."
          actionLabel="Nouveau projet"
          onAction={() => setDialogOpen(true)}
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
        onRowClick={(params) => navigate(`${paths.projects}/${params.row.id}`)}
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
      <PageHeader
        title="Projets"
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Projets', active: true },
        ]}
        actionComponent={
          <Button variant="contained" onClick={() => setDialogOpen(true)}>
            Nouveau projet
          </Button>
        }
      />
      <Paper
        sx={{
          flex: 1,
          p: { xs: 2, md: 3 },
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          {state.status === 'ready'
            ? `${state.data.totalElements} projet${state.data.totalElements > 1 ? 's' : ''}`
            : ' '}
        </Typography>
        <Box sx={{ flex: 1, minHeight: 320 }}>{renderBody()}</Box>
      </Paper>
      <ProjectFormDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSaved={reload} />
    </Stack>
  );
};

export default ProjectsPage;
