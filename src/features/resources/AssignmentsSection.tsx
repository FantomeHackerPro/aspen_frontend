import { FormEvent, useMemo, useState } from 'react';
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
import { ApiError, type Page, normalizePage } from 'services/http';
import {
  type Resource,
  type ResourceAssignment,
  type WorkItem,
  createResourceAssignment,
  deleteResourceAssignment,
  listResourceAssignments,
  listResources,
  listWorkItems,
  updateResourceAssignment,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

interface AssignmentsSectionProps {
  projectId: string;
}

interface AssignmentFormState {
  workItemId: string;
  units: string;
  periodStart: string;
  periodEnd: string;
  cost: string;
}

const emptyForm = (assignment?: ResourceAssignment): AssignmentFormState => ({
  workItemId: assignment?.workItemId ?? '',
  units: assignment?.units != null ? String(assignment.units) : '1',
  periodStart: assignment?.periodStart ? dayjs(assignment.periodStart).format('YYYY-MM-DD') : '',
  periodEnd: assignment?.periodEnd ? dayjs(assignment.periodEnd).format('YYYY-MM-DD') : '',
  cost: assignment?.cost != null ? String(assignment.cost) : '',
});

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

// Section affectations : sélecteur de ressource puis CRUD des affectations.
const AssignmentsSection = ({ projectId }: AssignmentsSectionProps) => {
  const { state: resourcesState } = useApiResource<Page<Resource>>(
    () => listResources(projectId, { page: 0, size: 500 }),
    [projectId],
  );
  const resources = resourcesState.status === 'ready' ? resourcesState.data.items : [];

  const [selectedResourceId, setSelectedResourceId] = useState<string>('');
  const selectedResource = resources.find((resource) => resource.id === selectedResourceId) ?? null;

  const { state, reload } = useApiResource<Page<ResourceAssignment>>(
    () =>
      selectedResourceId
        ? listResourceAssignments(projectId, selectedResourceId, { page: 0, size: 500 })
        : Promise.resolve(normalizePage<ResourceAssignment>([])),
    [projectId, selectedResourceId],
  );
  const { state: workItemsState } = useApiResource<Page<WorkItem>>(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceAssignment | null>(null);
  const [form, setForm] = useState<AssignmentFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ResourceAssignment | null>(null);
  const [busy, setBusy] = useState(false);

  const workItems = useMemo(
    () => (workItemsState.status === 'ready' ? workItemsState.data.items : []),
    [workItemsState],
  );
  const workItemNames = useMemo(
    () => new Map(workItems.map((item) => [item.id, item.name])),
    [workItems],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (assignment: ResourceAssignment) => {
    setEditing(assignment);
    setForm(emptyForm(assignment));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedResourceId) return;
    if (!editing && !form.workItemId) {
      setFormError('Sélectionnez un élément du WBS.');
      return;
    }
    const units = Number(form.units);
    if (!Number.isFinite(units) || units <= 0) {
      setFormError('Les unités doivent être un nombre positif.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        units,
        ...(form.periodStart ? { periodStart: `${form.periodStart}T00:00:00` } : {}),
        ...(form.periodEnd ? { periodEnd: `${form.periodEnd}T23:59:59` } : {}),
        ...(form.cost !== '' ? { cost: Number(form.cost) } : {}),
      };
      if (editing) {
        await updateResourceAssignment(projectId, selectedResourceId, editing.id, body);
      } else {
        await createResourceAssignment(projectId, selectedResourceId, {
          ...body,
          workItemId: form.workItemId,
        });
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
    if (!deleteTarget || !selectedResourceId) return;
    setBusy(true);
    try {
      await deleteResourceAssignment(projectId, selectedResourceId, deleteTarget.id);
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
        <Typography variant="h6">Affectations</Typography>
        <Button
          variant="contained"
          size="small"
          onClick={openCreate}
          disabled={!selectedResourceId}
        >
          Ajouter une affectation
        </Button>
      </Stack>
      <TextField
        select
        size="small"
        label="Ressource"
        value={selectedResourceId}
        onChange={(event) => setSelectedResourceId(event.target.value)}
        sx={{ maxWidth: 360 }}
      >
        <MenuItem value="">Sélectionner une ressource…</MenuItem>
        {resources.map((resource) => (
          <MenuItem key={resource.id} value={resource.id}>
            {resource.name}
          </MenuItem>
        ))}
      </TextField>
      {!selectedResourceId ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Sélectionnez une ressource pour afficher ses affectations.
        </Typography>
      ) : (
        <AsyncSection
          state={state}
          emptyText="Aucune affectation pour cette ressource."
          forbiddenText="Vous n’avez pas les droits pour consulter les affectations."
          errorText="Les affectations n’ont pas pu être chargées."
          onRetry={reload}
        >
          {(page) => (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Élément</TableCell>
                    <TableCell align="right">Unités</TableCell>
                    <TableCell>Début</TableCell>
                    <TableCell>Fin</TableCell>
                    <TableCell align="right">Coût</TableCell>
                    <TableCell align="right" />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {page.items.map((assignment) => (
                    <TableRow key={assignment.id}>
                      <TableCell>
                        {workItemNames.get(assignment.workItemId) ?? assignment.workItemId}
                      </TableCell>
                      <TableCell align="right">{assignment.units ?? '—'}</TableCell>
                      <TableCell>{formatDate(assignment.periodStart)}</TableCell>
                      <TableCell>{formatDate(assignment.periodEnd)}</TableCell>
                      <TableCell align="right">{assignment.cost ?? '—'}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Modifier">
                          <IconButton size="small" onClick={() => openEdit(assignment)}>
                            <IconifyIcon icon="material-symbols:edit-outline" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Supprimer">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => setDeleteTarget(assignment)}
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
      )}

      <Dialog
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">
          {editing
            ? 'Modifier l’affectation'
            : `Nouvelle affectation — ${selectedResource?.name ?? ''}`}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              {!editing ? (
                <TextField
                  select
                  required
                  label="Élément du WBS"
                  value={form.workItemId}
                  onChange={(event) => setForm({ ...form, workItemId: event.target.value })}
                >
                  {workItems.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
              ) : null}
              <TextField
                required
                label="Unités"
                type="number"
                value={form.units}
                onChange={(event) => setForm({ ...form, units: event.target.value })}
              />
              <TextField
                label="Début de période"
                type="date"
                value={form.periodStart}
                onChange={(event) => setForm({ ...form, periodStart: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Fin de période"
                type="date"
                value={form.periodEnd}
                onChange={(event) => setForm({ ...form, periodEnd: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Coût"
                type="number"
                value={form.cost}
                onChange={(event) => setForm({ ...form, cost: event.target.value })}
              />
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
        <DialogTitle>Supprimer l’affectation</DialogTitle>
        <DialogContent>
          <DialogContentText>Cette affectation sera définitivement supprimée.</DialogContentText>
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

export default AssignmentsSection;
