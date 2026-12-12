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
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type Dependency,
  type DependencyType,
  type WorkItem,
  createDependency,
  deleteDependency,
  listDependencies,
  listWorkItems,
  updateDependency,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const DEPENDENCY_TYPES: readonly DependencyType[] = ['FS', 'SS', 'FF', 'SF'];

interface DependenciesSectionProps {
  projectId: string;
}

interface DependencyFormState {
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  lag: string;
}

const emptyForm = (dependency?: Dependency): DependencyFormState => ({
  predecessorId: dependency?.predecessorId ?? '',
  successorId: dependency?.successorId ?? '',
  type: dependency?.type ?? 'FS',
  lag: dependency?.lag != null ? String(dependency.lag) : '0',
});

const TYPE_LABELS: Record<DependencyType, string> = {
  FS: 'Fin → Début',
  SS: 'Début → Début',
  FF: 'Fin → Fin',
  SF: 'Début → Fin',
};

// Section dépendances : liste + création/édition (type, lag)/suppression.
const DependenciesSection = ({ projectId }: DependenciesSectionProps) => {
  const { state, reload } = useApiResource<Page<Dependency>>(
    () => listDependencies(projectId, { page: 0, size: 500 }),
    [projectId],
  );
  const { state: workItemsState } = useApiResource<Page<WorkItem>>(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Dependency | null>(null);
  const [form, setForm] = useState<DependencyFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Dependency | null>(null);
  const [busy, setBusy] = useState(false);

  const workItems = workItemsState.status === 'ready' ? workItemsState.data.items : [];
  const workItemNames = useMemo(
    () => new Map(workItems.map((item) => [item.id, item.name])),
    [workItems],
  );
  const itemName = (id: string) => workItemNames.get(id) ?? id.slice(0, 8);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (dependency: Dependency) => {
    setEditing(dependency);
    setForm(emptyForm(dependency));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.predecessorId || !form.successorId) {
      setFormError('Sélectionnez les deux éléments.');
      return;
    }
    if (form.predecessorId === form.successorId) {
      setFormError('Un élément ne peut pas dépendre de lui-même.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        type: form.type,
        lag: form.lag ? Number(form.lag) : 0,
      };
      if (editing) {
        await updateDependency(projectId, editing.id, body);
      } else {
        await createDependency(projectId, {
          ...body,
          predecessorId: form.predecessorId,
          successorId: form.successorId,
        });
      }
      setFormOpen(false);
      reload();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.isConflict
          ? 'Cette dépendance existe déjà ou créerait un cycle.'
          : error instanceof ApiError && error.isForbidden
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
      await deleteDependency(projectId, deleteTarget.id);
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
        <Typography variant="h6">Dépendances</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter une dépendance
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucune dépendance."
        forbiddenText="Vous n’avez pas les droits pour consulter les dépendances."
        errorText="Les dépendances n’ont pas pu être chargées."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Prédécesseur</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Successeur</TableCell>
                  <TableCell>Décalage</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((dependency) => (
                  <TableRow key={dependency.id}>
                    <TableCell>{itemName(dependency.predecessorId)}</TableCell>
                    <TableCell>{TYPE_LABELS[dependency.type]}</TableCell>
                    <TableCell>{itemName(dependency.successorId)}</TableCell>
                    <TableCell>{dependency.lag ?? 0}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(dependency)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(dependency)}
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
          {editing ? 'Modifier la dépendance' : 'Nouvelle dépendance'}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              {!editing ? (
                <>
                  <TextField
                    select
                    required
                    label="Prédécesseur"
                    value={form.predecessorId}
                    onChange={(event) => setForm({ ...form, predecessorId: event.target.value })}
                  >
                    {workItems.map((item) => (
                      <MenuItem key={item.id} value={item.id}>
                        {item.name}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    select
                    required
                    label="Successeur"
                    value={form.successorId}
                    onChange={(event) => setForm({ ...form, successorId: event.target.value })}
                  >
                    {workItems.map((item) => (
                      <MenuItem key={item.id} value={item.id}>
                        {item.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </>
              ) : null}
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Type"
                  value={form.type}
                  onChange={(event) =>
                    setForm({ ...form, type: event.target.value as DependencyType })
                  }
                  sx={{ flex: 1 }}
                >
                  {DEPENDENCY_TYPES.map((type) => (
                    <MenuItem key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Décalage"
                  type="number"
                  value={form.lag}
                  onChange={(event) => setForm({ ...form, lag: event.target.value })}
                  sx={{ flex: 1 }}
                />
              </Stack>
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
        <DialogTitle>Supprimer la dépendance</DialogTitle>
        <DialogContent>
          <DialogContentText>Cette dépendance sera définitivement supprimée.</DialogContentText>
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

export default DependenciesSection;
