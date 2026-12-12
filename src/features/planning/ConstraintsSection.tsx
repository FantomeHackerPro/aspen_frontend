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
  type Constraint,
  type ConstraintType,
  type WorkItem,
  createConstraint,
  deleteConstraint,
  listConstraints,
  listWorkItems,
  updateConstraint,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const CONSTRAINT_TYPES: readonly ConstraintType[] = [
  'ASAP',
  'ALAP',
  'START_NO_EARLIER_THAN',
  'START_NO_LATER_THAN',
  'FINISH_NO_EARLIER_THAN',
  'FINISH_NO_LATER_THAN',
];

const TYPE_LABELS: Record<ConstraintType, string> = {
  ASAP: 'Dès que possible',
  ALAP: 'Aussi tard que possible',
  START_NO_EARLIER_THAN: 'Début ≥ date',
  START_NO_LATER_THAN: 'Début ≤ date',
  FINISH_NO_EARLIER_THAN: 'Fin ≥ date',
  FINISH_NO_LATER_THAN: 'Fin ≤ date',
};

interface ConstraintsSectionProps {
  projectId: string;
}

interface ConstraintFormState {
  workItemId: string;
  type: ConstraintType;
  constraintDate: string;
}

const emptyForm = (constraint?: Constraint): ConstraintFormState => ({
  workItemId: constraint?.workItemId ?? '',
  type: constraint?.type ?? 'ASAP',
  constraintDate: constraint?.constraintDate
    ? dayjs(constraint.constraintDate).format('YYYY-MM-DD')
    : '',
});

// Section contraintes : liste + création/édition/suppression.
const ConstraintsSection = ({ projectId }: ConstraintsSectionProps) => {
  const { state, reload } = useApiResource<Page<Constraint>>(
    () => listConstraints(projectId, { page: 0, size: 500 }),
    [projectId],
  );
  const { state: workItemsState } = useApiResource<Page<WorkItem>>(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Constraint | null>(null);
  const [form, setForm] = useState<ConstraintFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Constraint | null>(null);
  const [busy, setBusy] = useState(false);

  const workItems = workItemsState.status === 'ready' ? workItemsState.data.items : [];
  const workItemNames = useMemo(
    () => new Map(workItems.map((item) => [item.id, item.name])),
    [workItems],
  );

  const needsDate = form.type !== 'ASAP' && form.type !== 'ALAP';

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (constraint: Constraint) => {
    setEditing(constraint);
    setForm(emptyForm(constraint));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.workItemId) {
      setFormError('Sélectionnez un élément.');
      return;
    }
    if (needsDate && !form.constraintDate) {
      setFormError('Une date est requise pour ce type de contrainte.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      // `constraintDate` est requis par le contrat même pour ASAP/ALAP (qui
      // n'utilisent pas de date) : on envoie une chaîne vide plutôt qu'une date
      // inventée ; le backend reste l'autorité sur l'interprétation (SEC-30).
      const body = {
        type: form.type,
        constraintDate: form.constraintDate ? `${form.constraintDate}T00:00:00` : '',
      };
      if (editing) {
        await updateConstraint(projectId, editing.id, body);
      } else {
        await createConstraint(projectId, { ...body, workItemId: form.workItemId });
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
      await deleteConstraint(projectId, deleteTarget.id);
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
        <Typography variant="h6">Contraintes</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter une contrainte
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucune contrainte."
        forbiddenText="Vous n’avez pas les droits pour consulter les contraintes."
        errorText="Les contraintes n’ont pas pu être chargées."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Élément</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((constraint) => (
                  <TableRow key={constraint.id}>
                    <TableCell>
                      {workItemNames.get(constraint.workItemId) ?? constraint.workItemId}
                    </TableCell>
                    <TableCell>{TYPE_LABELS[constraint.type]}</TableCell>
                    <TableCell>
                      {constraint.constraintDate
                        ? dayjs(constraint.constraintDate).format('DD/MM/YYYY')
                        : '—'}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(constraint)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(constraint)}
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
          {editing ? 'Modifier la contrainte' : 'Nouvelle contrainte'}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              {!editing ? (
                <TextField
                  select
                  required
                  label="Élément"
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
                select
                label="Type"
                value={form.type}
                onChange={(event) =>
                  setForm({ ...form, type: event.target.value as ConstraintType })
                }
              >
                {CONSTRAINT_TYPES.map((type) => (
                  <MenuItem key={type} value={type}>
                    {TYPE_LABELS[type]}
                  </MenuItem>
                ))}
              </TextField>
              {needsDate ? (
                <TextField
                  required
                  label="Date"
                  type="date"
                  value={form.constraintDate}
                  onChange={(event) => setForm({ ...form, constraintDate: event.target.value })}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              ) : null}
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
        <DialogTitle>Supprimer la contrainte</DialogTitle>
        <DialogContent>
          <DialogContentText>Cette contrainte sera définitivement supprimée.</DialogContentText>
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

export default ConstraintsSection;
