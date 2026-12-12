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
import { ApiError, type Page } from 'services/http';
import {
  type Milestone,
  type WorkItem,
  createMilestone,
  deleteMilestone,
  listMilestones,
  listWorkItems,
  updateMilestone,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

interface MilestonesSectionProps {
  projectId: string;
}

interface MilestoneFormState {
  workItemId: string;
  name: string;
  date: string;
}

const emptyForm = (milestone?: Milestone): MilestoneFormState => ({
  workItemId: milestone?.workItemId ?? '',
  name: milestone?.name ?? '',
  date: milestone?.date ? dayjs(milestone.date).format('YYYY-MM-DD') : '',
});

// Section jalons : liste + création/édition/suppression.
const MilestonesSection = ({ projectId }: MilestonesSectionProps) => {
  const { state, reload } = useApiResource<Page<Milestone>>(
    () => listMilestones(projectId, { page: 0, size: 200 }),
    [projectId],
  );
  const { state: workItemsState } = useApiResource<Page<WorkItem>>(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [form, setForm] = useState<MilestoneFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Milestone | null>(null);
  const [busy, setBusy] = useState(false);

  const workItems = workItemsState.status === 'ready' ? workItemsState.data.items : [];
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

  const openEdit = (milestone: Milestone) => {
    setEditing(milestone);
    setForm(emptyForm(milestone));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.date) {
      setFormError('Le nom et la date sont requis.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        workItemId: form.workItemId || undefined,
        name: form.name.trim(),
        date: `${form.date}T00:00:00`,
      };
      if (editing) {
        await updateMilestone(projectId, editing.id, body);
      } else {
        await createMilestone(projectId, body);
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
      await deleteMilestone(projectId, deleteTarget.id);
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
        <Typography variant="h6">Jalons</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter un jalon
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucun jalon."
        forbiddenText="Vous n’avez pas les droits pour consulter les jalons."
        errorText="Les jalons n’ont pas pu être chargés."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Nom</TableCell>
                  <TableCell>Élément lié</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((milestone) => (
                  <TableRow key={milestone.id}>
                    <TableCell>{milestone.name}</TableCell>
                    <TableCell>
                      {milestone.workItemId
                        ? (workItemNames.get(milestone.workItemId) ?? milestone.workItemId)
                        : '—'}
                    </TableCell>
                    <TableCell>
                      {milestone.date ? dayjs(milestone.date).format('DD/MM/YYYY') : '—'}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(milestone)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(milestone)}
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
        <DialogTitle component="h6">{editing ? 'Modifier le jalon' : 'Nouveau jalon'}</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                required
                label="Nom"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
              <TextField
                select
                label="Élément lié (optionnel)"
                value={form.workItemId}
                onChange={(event) => setForm({ ...form, workItemId: event.target.value })}
              >
                <MenuItem value="">— Aucun —</MenuItem>
                {workItems.map((item) => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                required
                label="Date"
                type="date"
                value={form.date}
                onChange={(event) => setForm({ ...form, date: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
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
        <DialogTitle>Supprimer le jalon</DialogTitle>
        <DialogContent>
          <DialogContentText>
            « {deleteTarget?.name} » sera définitivement supprimé.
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

export default MilestonesSection;
