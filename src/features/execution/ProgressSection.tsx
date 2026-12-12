import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError } from 'services/http';
import {
  type ExecutionStatus,
  type ProgressEntry,
  type WorkItem,
  createExecutionUpdate,
  listProgress,
  listWorkItems,
} from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

const EXECUTION_STATUSES: readonly ExecutionStatus[] = ['TODO', 'IN_PROGRESS', 'BLOCKED', 'DONE'];

const STATUS_LABELS: Record<ExecutionStatus, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  BLOCKED: 'Bloqué',
  DONE: 'Terminé',
};

const STATUS_COLORS: Record<ExecutionStatus, 'default' | 'info' | 'warning' | 'success'> = {
  TODO: 'default',
  IN_PROGRESS: 'info',
  BLOCKED: 'warning',
  DONE: 'success',
};

interface ProgressSectionProps {
  projectId: string;
}

interface UpdateFormState {
  workItemId: string;
  progress: string;
  status: ExecutionStatus;
  actualStart: string;
  actualEnd: string;
}

const emptyForm = (): UpdateFormState => ({
  workItemId: '',
  progress: '0',
  status: 'IN_PROGRESS',
  actualStart: '',
  actualEnd: '',
});

// Section avancement : progression par élément + saisie de mises à jour.
const ProgressSection = ({ projectId }: ProgressSectionProps) => {
  const { state, reload } = useApiResource<ProgressEntry[]>(
    () => listProgress(projectId),
    [projectId],
  );
  const { state: workItemsState } = useApiResource(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<UpdateFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error'; text: string } | null>(
    null,
  );

  const workItems: WorkItem[] = workItemsState.status === 'ready' ? workItemsState.data.items : [];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.workItemId) {
      setFormError('Sélectionnez un élément du WBS.');
      return;
    }
    const progress = Number(form.progress);
    if (!Number.isFinite(progress) || progress < 0 || progress > 100) {
      setFormError('La progression doit être comprise entre 0 et 100.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    setFeedback(null);
    try {
      await createExecutionUpdate(projectId, {
        workItemId: form.workItemId,
        progress,
        status: form.status,
        ...(form.actualStart ? { actualStart: `${form.actualStart}T00:00:00` } : {}),
        ...(form.actualEnd ? { actualEnd: `${form.actualEnd}T00:00:00` } : {}),
      });
      setFormOpen(false);
      setForm(emptyForm());
      setFeedback({ severity: 'success', text: 'Mise à jour d’exécution enregistrée.' });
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

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">Avancement</Typography>
        <Button
          variant="contained"
          size="small"
          onClick={() => {
            setForm(emptyForm());
            setFormError(null);
            setFormOpen(true);
          }}
        >
          Nouvelle mise à jour
        </Button>
      </Stack>
      {feedback ? <Alert severity={feedback.severity}>{feedback.text}</Alert> : null}
      <AsyncSection
        state={state}
        emptyText="Aucun avancement à afficher."
        forbiddenText="Vous n’avez pas les droits pour consulter l’avancement."
        errorText="L’avancement n’a pas pu être chargé."
        onRetry={reload}
        isEmpty={(entries) => entries.length === 0}
      >
        {(entries) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Élément</TableCell>
                  <TableCell>Progression</TableCell>
                  <TableCell align="right">%</TableCell>
                  <TableCell>Statut</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {entries.map((entry) => {
                  const value = entry.progress ?? entry.ownProgress ?? 0;
                  return (
                    <TableRow key={entry.workItemId}>
                      <TableCell>
                        {entry.name}
                        {entry.hasChildren ? ' (agrégé)' : ''}
                      </TableCell>
                      <TableCell sx={{ minWidth: 160 }}>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(100, Math.max(0, value))}
                        />
                      </TableCell>
                      <TableCell align="right">{Math.round(value)} %</TableCell>
                      <TableCell>
                        {entry.status ? (
                          <Chip
                            label={STATUS_LABELS[entry.status]}
                            color={STATUS_COLORS[entry.status]}
                            size="small"
                          />
                        ) : (
                          '—'
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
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
        <DialogTitle component="h6">Nouvelle mise à jour d’exécution</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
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
              <TextField
                required
                label="Progression (%)"
                type="number"
                inputProps={{ min: 0, max: 100 }}
                value={form.progress}
                onChange={(event) => setForm({ ...form, progress: event.target.value })}
              />
              <TextField
                select
                required
                label="Statut"
                value={form.status}
                onChange={(event) =>
                  setForm({ ...form, status: event.target.value as ExecutionStatus })
                }
              >
                {EXECUTION_STATUSES.map((status) => (
                  <MenuItem key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Début réel"
                type="date"
                value={form.actualStart}
                onChange={(event) => setForm({ ...form, actualStart: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Fin réelle"
                type="date"
                value={form.actualEnd}
                onChange={(event) => setForm({ ...form, actualEnd: event.target.value })}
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
              {submitting ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
};

export default ProgressSection;
