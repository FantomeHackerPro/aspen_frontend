import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import paths from 'routes/paths';
import { ApiError } from 'services/http';
import {
  type Project,
  type ProjectStatus,
  archiveProject,
  deleteProject,
  getProject,
  projectManagementConfigured,
  restoreProject,
} from 'services/project-management/client';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';
import ProjectFormDialog from './ProjectFormDialog';
import ProjectMembersSection from './ProjectMembersSection';

const STATUS_COLORS: Record<ProjectStatus, 'default' | 'success' | 'warning'> = {
  DRAFT: 'default',
  ACTIVE: 'success',
  ARCHIVED: 'warning',
};

const SUB_MODULES = [
  { label: 'Planification', segment: 'planning', icon: 'material-symbols:account-tree-outline' },
  { label: 'Ressources', segment: 'resources', icon: 'material-symbols:groups-outline' },
  { label: 'Finance', segment: 'finance', icon: 'material-symbols:payments-outline' },
  { label: 'Exécution', segment: 'execution', icon: 'material-symbols:monitoring-outline' },
];

interface FieldProps {
  label: string;
  children: React.ReactNode;
}

const Field = ({ label, children }: FieldProps) => (
  <Stack spacing={0.25}>
    <Typography variant="caption" sx={{ color: 'text.secondary', textTransform: 'uppercase' }}>
      {label}
    </Typography>
    <Typography variant="body2">{children}</Typography>
  </Stack>
);

const ProjectDetailPage = () => {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const { state, reload } = useApiResource<Project | null>(async () => {
    if (!projectManagementConfigured || !projectId) return null;
    return getProject(projectId);
  }, [projectId]);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const runLifecycleAction = async (action: 'archive' | 'restore' | 'delete') => {
    setActionBusy(true);
    setActionError(null);
    try {
      if (action === 'archive') await archiveProject(projectId);
      else if (action === 'restore') await restoreProject(projectId);
      else {
        await deleteProject(projectId);
        navigate(paths.projects);
        return;
      }
      reload();
    } catch (error) {
      setActionError(
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour cette action.'
          : 'L’opération a échoué. Réessayez.',
      );
    } finally {
      setActionBusy(false);
      setDeleteOpen(false);
    }
  };

  const renderBody = () => {
    if (!projectManagementConfigured || !projectId) {
      return (
        <FeedbackState
          kind="info"
          title="Projet indisponible"
          description="L’API Project Management n’est pas configurée ou l’identifiant est invalide."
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
    if (state.status === 'error' || state.data === null) {
      const error = state.status === 'error' ? state.error : null;
      if (error instanceof ApiError && error.isNotFound) {
        return (
          <FeedbackState
            kind="error"
            title="Projet introuvable"
            description="Ce projet n’existe pas ou a été supprimé."
            actionLabel="Retour aux projets"
            actionHref={paths.projects}
          />
        );
      }
      if (error instanceof ApiError && error.isForbidden) {
        return (
          <FeedbackState
            kind="forbidden"
            title="Accès refusé"
            description="Vous n’avez pas accès à ce projet."
          />
        );
      }
      return (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="Le projet n’a pas pu être chargé. Réessayez."
          actionLabel="Réessayer"
          onAction={reload}
        />
      );
    }
    const project = state.data;
    const archived = project.status === 'ARCHIVED';
    return (
      <Stack spacing={3}>
        {actionError ? <Alert severity="error">{actionError}</Alert> : null}
        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              alignItems={{ sm: 'center' }}
              justifyContent="space-between"
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="h5">{project.name}</Typography>
                <Chip
                  size="small"
                  label={project.status}
                  color={STATUS_COLORS[project.status]}
                  variant="outlined"
                />
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button
                  variant="soft"
                  color="neutral"
                  onClick={() => setEditOpen(true)}
                  disabled={archived}
                >
                  Modifier
                </Button>
                {archived ? (
                  <Button
                    variant="soft"
                    color="primary"
                    onClick={() => void runLifecycleAction('restore')}
                    disabled={actionBusy}
                  >
                    Restaurer
                  </Button>
                ) : (
                  <Button
                    variant="soft"
                    color="warning"
                    onClick={() => void runLifecycleAction('archive')}
                    disabled={actionBusy}
                  >
                    Archiver
                  </Button>
                )}
                <Button
                  variant="soft"
                  color="error"
                  onClick={() => setDeleteOpen(true)}
                  disabled={actionBusy}
                >
                  Supprimer
                </Button>
              </Stack>
            </Stack>
            {project.description ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {project.description}
              </Typography>
            ) : null}
            <Divider />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={4} flexWrap="wrap" useFlexGap>
              <Field label="Organisation">{project.organizationId}</Field>
              <Field label="Début">
                {project.startDate ? dayjs(project.startDate).format('DD/MM/YYYY') : '—'}
              </Field>
              <Field label="Fin">
                {project.endDate ? dayjs(project.endDate).format('DD/MM/YYYY') : '—'}
              </Field>
              <Field label="Créé le">{dayjs(project.createdAt).format('DD/MM/YYYY HH:mm')}</Field>
            </Stack>
          </Stack>
        </Paper>

        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <Stack spacing={2}>
            <Typography variant="h6">Sous-domaines</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {SUB_MODULES.map((sub) => (
                <Button
                  key={sub.segment}
                  variant="outlined"
                  size="small"
                  href={`${paths.projects}/${project.id}/${sub.segment}`}
                >
                  {sub.label}
                </Button>
              ))}
            </Stack>
          </Stack>
        </Paper>

        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <ProjectMembersSection projectId={project.id} />
        </Paper>
      </Stack>
    );
  };

  const project = state.status === 'ready' ? state.data : null;

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title={project ? project.name : 'Projet'}
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Projets', url: paths.projects },
          { label: project?.name ?? projectId, active: true },
        ]}
      />
      <Stack sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{renderBody()}</Stack>

      {project ? (
        <ProjectFormDialog
          open={editOpen}
          project={project}
          onClose={() => setEditOpen(false)}
          onSaved={reload}
        />
      ) : null}

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)}>
        <DialogTitle>Supprimer le projet</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Cette action est définitive. Le projet et ses données associées seront supprimés.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button variant="soft" color="neutral" onClick={() => setDeleteOpen(false)}>
            Annuler
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={actionBusy}
            onClick={() => void runLifecycleAction('delete')}
          >
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

export default ProjectDetailPage;
