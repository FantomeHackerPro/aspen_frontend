import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type Calendar,
  type Resource,
  type ResourceType,
  createResource,
  deleteResource,
  listCalendars,
  listResources,
  updateResource,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const RESOURCE_TYPES: readonly ResourceType[] = ['HUMAN', 'EQUIPMENT', 'MATERIAL'];

const TYPE_LABELS: Record<ResourceType, string> = {
  HUMAN: 'Humain',
  EQUIPMENT: 'Équipement',
  MATERIAL: 'Matériel',
};

interface ResourcesSectionProps {
  projectId: string;
}

interface ResourceFormState {
  type: ResourceType;
  name: string;
  capacity: string;
  cost: string;
  calendarId: string;
}

const emptyForm = (resource?: Resource): ResourceFormState => ({
  type: resource?.type ?? 'HUMAN',
  name: resource?.name ?? '',
  capacity: resource?.capacity != null ? String(resource.capacity) : '',
  cost: resource?.cost != null ? String(resource.cost) : '',
  calendarId: resource?.calendarId ?? '',
});

// Section ressources : liste + création/édition/suppression.
const ResourcesSection = ({ projectId }: ResourcesSectionProps) => {
  const { state, reload } = useApiResource<Page<Resource>>(
    () => listResources(projectId, { page: 0, size: 500 }),
    [projectId],
  );
  const { state: calendarsState } = useApiResource<Page<Calendar>>(
    () => listCalendars(projectId, { page: 0, size: 500 }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [form, setForm] = useState<ResourceFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);
  const [busy, setBusy] = useState(false);

  const calendars = calendarsState.status === 'ready' ? calendarsState.data.items : [];

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (resource: Resource) => {
    setEditing(resource);
    setForm(emptyForm(resource));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setFormError('Le nom est requis.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        type: form.type,
        name: form.name.trim(),
        ...(form.capacity !== '' ? { capacity: Number(form.capacity) } : {}),
        ...(form.cost !== '' ? { cost: Number(form.cost) } : {}),
        ...(form.calendarId ? { calendarId: form.calendarId } : {}),
      };
      if (editing) {
        await updateResource(projectId, editing.id, body);
      } else {
        await createResource(projectId, body);
      }
      setFormOpen(false);
      reload();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour cette action.'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteResource(projectId, deleteTarget.id);
      setDeleteTarget(null);
      reload();
    } catch {
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">Ressources</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter une ressource
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucune ressource."
        forbiddenText="Vous n’avez pas les droits pour consulter les ressources."
        errorText="Les ressources n’ont pas pu être chargées."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Nom</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell align="right">Capacité</TableCell>
                  <TableCell align="right">Coût</TableCell>
                  <TableCell>Créée le</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((resource) => (
                  <TableRow key={resource.id}>
                    <TableCell>{resource.name}</TableCell>
                    <TableCell>{TYPE_LABELS[resource.type]}</TableCell>
                    <TableCell align="right">
                      {resource.capacity != null ? resource.capacity : '—'}
                    </TableCell>
                    <TableCell align="right">
                      {resource.cost != null ? resource.cost : '—'}
                    </TableCell>
                    <TableCell>{dayjs(resource.createdAt).format('DD/MM/YYYY')}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(resource)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(resource)}
                        >
                          <IconifyIcon icon="material-symbols:delete-outline" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </AsyncSection>

      <Dialog
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">
          {editing ? 'Modifier la ressource' : 'Nouvelle ressource'}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                select
                required
                label="Type"
                value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value as ResourceType })}
              >
                {RESOURCE_TYPES.map((type) => (
                  <MenuItem key={type} value={type}>
                    {TYPE_LABELS[type]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                required
                label="Nom"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
              <TextField
                label="Capacité"
                type="number"
                value={form.capacity}
                onChange={(event) => setForm({ ...form, capacity: event.target.value })}
              />
              <TextField
                label="Coût"
                type="number"
                value={form.cost}
                onChange={(event) => setForm({ ...form, cost: event.target.value })}
              />
              <TextField
                select
                label="Calendrier"
                value={form.calendarId}
                onChange={(event) => setForm({ ...form, calendarId: event.target.value })}
              >
                <MenuItem value="">Aucun</MenuItem>
                {calendars.map((calendar) => (
                  <MenuItem key={calendar.id} value={calendar.id}>
                    {calendar.timezone}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              variant="soft"
              color="neutral"
              onClick={() => setFormOpen(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Enregistrement…' : editing ? 'Enregistrer' : 'Créer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Supprimer la ressource</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {`La ressource « ${deleteTarget?.name ?? ''} » et ses affectations seront définitivement supprimées.`}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button variant="soft" color="neutral" onClick={() => setDeleteTarget(null)}>
            Annuler
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={busy}
            onClick={() => void handleDelete()}
          >
            Supprimer
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

export default ResourcesSection;
