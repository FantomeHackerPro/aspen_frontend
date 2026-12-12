import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { ApiError } from 'services/http';
import {
  type Organization,
  type Project,
  type ProjectStatus,
  createProject,
  listOrganizations,
  updateProject,
} from 'services/project-management/client';

const PROJECT_STATUSES: readonly ProjectStatus[] = ['DRAFT', 'ACTIVE', 'ARCHIVED'];

interface ProjectFormDialogProps {
  open: boolean;
  /** Projet en édition ; absent = création. */
  project?: Project;
  onClose: () => void;
  onSaved: (project: Project) => void;
}

// Formulaire création/édition d'un projet (POST/PUT /api/v1/projects).
// En création, l'organisation est choisie parmi les organisations visibles
// (GET /organizations) — le backend reste l'autorité (SEC-30).
const ProjectFormDialog = ({ open, project, onClose, onSaved }: ProjectFormDialogProps) => {
  const isEdit = Boolean(project);
  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'DRAFT');
  const [startDate, setStartDate] = useState(project?.startDate ?? '');
  const [endDate, setEndDate] = useState(project?.endDate ?? '');
  const [organizationId, setOrganizationId] = useState('');
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationsError, setOrganizationsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || isEdit) return;
    let cancelled = false;
    listOrganizations({ page: 0, size: 100 })
      .then((page) => {
        if (cancelled) return;
        setOrganizations(page.items);
        setOrganizationsError(false);
        setOrganizationId((current) => current || page.items[0]?.id || '');
      })
      .catch(() => {
        if (!cancelled) setOrganizationsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isEdit]);

  useEffect(() => {
    if (!open) return;
    setName(project?.name ?? '');
    setDescription(project?.description ?? '');
    setStatus(project?.status ?? 'DRAFT');
    setStartDate(project?.startDate ?? '');
    setEndDate(project?.endDate ?? '');
    setError(null);
    setSubmitting(false);
  }, [open, project]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Le nom du projet est requis.');
      return;
    }
    if (!isEdit && !organizationId) {
      setError('Sélectionnez une organisation.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const saved = isEdit
        ? await updateProject(project!.id, {
            name: name.trim(),
            description: description.trim() || undefined,
            status,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          })
        : await createProject({
            organizationId,
            name: name.trim(),
            description: description.trim() || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          });
      onSaved(saved);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) {
        setError('Un projet avec ces informations existe déjà.');
      } else if (err instanceof ApiError && err.isForbidden) {
        setError('Vous n’avez pas les droits pour cette action.');
      } else {
        setError('L’enregistrement a échoué. Réessayez.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle component="h6">{isEdit ? 'Modifier le projet' : 'Nouveau projet'}</DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            {!isEdit ? (
              <TextField
                select
                required
                label="Organisation"
                value={organizationId}
                onChange={(event) => setOrganizationId(event.target.value)}
                disabled={organizationsError || organizations.length === 0}
                helperText={
                  organizationsError
                    ? 'Impossible de charger les organisations.'
                    : organizations.length === 0
                      ? 'Aucune organisation disponible.'
                      : undefined
                }
              >
                {organizations.map((organization) => (
                  <MenuItem key={organization.id} value={organization.id}>
                    {organization.name}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}
            <TextField
              required
              label="Nom"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
            <TextField
              label="Description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              multiline
              minRows={2}
            />
            {isEdit ? (
              <TextField
                select
                label="Statut"
                value={status}
                onChange={(event) => setStatus(event.target.value as ProjectStatus)}
              >
                {PROJECT_STATUSES.map((value) => (
                  <MenuItem key={value} value={value}>
                    {value}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Début"
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ flex: 1 }}
              />
              <TextField
                label="Fin"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ flex: 1 }}
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="soft" color="neutral" onClick={onClose} disabled={submitting}>
            Annuler
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default ProjectFormDialog;
