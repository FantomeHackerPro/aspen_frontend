import { useState } from 'react';
import { useParams } from 'react-router';
import { Button, Chip, CircularProgress, Divider, Paper, Stack, Typography } from '@mui/material';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import paths from 'routes/paths';
import { ApiError } from 'services/http';
import {
  type Organization,
  type OrganizationStatus,
  getOrganization,
  projectManagementConfigured,
} from 'services/project-management/client';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';
import OrganizationFormDialog from './OrganizationFormDialog';
import OrganizationInvitationsSection from './OrganizationInvitationsSection';
import OrganizationMembersSection from './OrganizationMembersSection';
import OrganizationPermissionsSection from './OrganizationPermissionsSection';

const STATUS_COLORS: Record<OrganizationStatus, 'success' | 'warning'> = {
  ACTIVE: 'success',
  ARCHIVED: 'warning',
};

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

const OrganizationDetailPage = () => {
  const { id = '' } = useParams();
  const { state, reload } = useApiResource<Organization | null>(async () => {
    if (!projectManagementConfigured || !id) return null;
    return getOrganization(id);
  }, [id]);

  const [editOpen, setEditOpen] = useState(false);

  const renderBody = () => {
    if (!projectManagementConfigured || !id) {
      return (
        <FeedbackState
          kind="info"
          title="Organisation indisponible"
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
            title="Organisation introuvable"
            description="Cette organisation n’existe pas."
            actionLabel="Retour aux organisations"
            actionHref={paths.organizations}
          />
        );
      }
      if (error instanceof ApiError && error.isForbidden) {
        return (
          <FeedbackState
            kind="forbidden"
            title="Accès refusé"
            description="Vous n’avez pas accès à cette organisation."
          />
        );
      }
      return (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="L’organisation n’a pas pu être chargée. Réessayez."
          actionLabel="Réessayer"
          onAction={reload}
        />
      );
    }
    const organization = state.data;
    return (
      <Stack spacing={3}>
        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              alignItems={{ sm: 'center' }}
              justifyContent="space-between"
            >
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="h5">{organization.name}</Typography>
                <Chip
                  size="small"
                  label={organization.status}
                  color={STATUS_COLORS[organization.status]}
                  variant="outlined"
                />
              </Stack>
              <Button variant="soft" color="neutral" onClick={() => setEditOpen(true)}>
                Modifier
              </Button>
            </Stack>
            {organization.description ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {organization.description}
              </Typography>
            ) : null}
            <Divider />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={4} flexWrap="wrap" useFlexGap>
              <Field label="Propriétaire">{organization.ownerUserId ?? '—'}</Field>
              <Field label="Créée le">
                {dayjs(organization.createdAt).format('DD/MM/YYYY HH:mm')}
              </Field>
              <Field label="Mise à jour">
                {dayjs(organization.updatedAt).format('DD/MM/YYYY HH:mm')}
              </Field>
            </Stack>
          </Stack>
        </Paper>

        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <OrganizationMembersSection organizationId={organization.id} />
        </Paper>
        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <OrganizationInvitationsSection organizationId={organization.id} />
        </Paper>
        <Paper sx={{ p: { xs: 3, md: 4 } }}>
          <OrganizationPermissionsSection organizationId={organization.id} />
        </Paper>
      </Stack>
    );
  };

  const organization = state.status === 'ready' ? state.data : null;

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title={organization?.name ?? 'Organisation'}
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Organisations', url: paths.organizations },
          { label: organization?.name ?? id, active: true },
        ]}
      />
      <Stack sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{renderBody()}</Stack>

      {organization ? (
        <OrganizationFormDialog
          open={editOpen}
          organization={organization}
          onClose={() => setEditOpen(false)}
          onSaved={reload}
        />
      ) : null}
    </Stack>
  );
};

export default OrganizationDetailPage;
