import { FormEvent, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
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
  type WorkItem,
  type WorkItemStatus,
  type WorkItemType,
  createWorkItem,
  deleteWorkItem,
  listWorkItems,
  moveWorkItem,
  updateWorkItem,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const WORK_ITEM_TYPES: readonly WorkItemType[] = ['TASK', 'SUBTASK', 'MILESTONE'];
const WORK_ITEM_STATUSES: readonly WorkItemStatus[] = ['TODO', 'IN_PROGRESS', 'DONE'];

const TYPE_LABELS: Record<WorkItemType, string> = {
  TASK: 'Tâche',
  SUBTASK: 'Sous-tâche',
  MILESTONE: 'Jalon',
};

const STATUS_COLORS: Record<WorkItemStatus, 'default' | 'info' | 'success'> = {
  TODO: 'default',
  IN_PROGRESS: 'info',
  DONE: 'success',
};

interface WorkItemsSectionProps {
  projectId: string;
}

interface WorkItemFormState {
  parentId: string;
  type: WorkItemType;
  name: string;
  description: string;
  duration: string;
  plannedStart: string;
  plannedEnd: string;
  status: WorkItemStatus;
}

const emptyForm = (item?: WorkItem): WorkItemFormState => ({
  parentId: item?.parentId ?? '',
  type: item?.type ?? 'TASK',
  name: item?.name ?? '',
  description: item?.description ?? '',
  duration: item?.duration != null ? String(item.duration) : '',
  plannedStart: item?.plannedStart ? dayjs(item.plannedStart).format('YYYY-MM-DD') : '',
  plannedEnd: item?.plannedEnd ? dayjs(item.plannedEnd).format('YYYY-MM-DD') : '',
  status: item?.status ?? 'TODO',
});

const toDateTime = (date: string) => (date ? `${date}T00:00:00` : undefined);

// Section WBS : arborescence des work items (lecture + CRUD + déplacement).
const WorkItemsSection = ({ projectId }: WorkItemsSectionProps) => {
  const { state, reload } = useApiResource<Page<WorkItem>>(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkItem | null>(null);
  const [form, setForm] = useState<WorkItemFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [moveTarget, setMoveTarget] = useState<WorkItem | null>(null);
  const [moveParentId, setMoveParentId] = useState('');
  const [movePosition, setMovePosition] = useState('0');
  const [moveError, setMoveError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<WorkItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const items = state.status === 'ready' ? state.data.items : [];

  // Aplatissement de l'arbre : profondeur + tri par sortOrder dans chaque niveau.
  const rows = useMemo(() => {
    const byParent = new Map<string | null, WorkItem[]>();
    for (const item of items) {
      const key = item.parentId ?? null;
      const list = byParent.get(key) ?? [];
      list.push(item);
      byParent.set(key, list);
    }
    for (const list of byParent.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    }
    const flat: { item: WorkItem; depth: number }[] = [];
    const visit = (parentId: string | null, depth: number) => {
      for (const item of byParent.get(parentId) ?? []) {
        flat.push({ item, depth });
        visit(item.id, depth + 1);
      }
    };
    visit(null, 0);
    // Éléments orphelins (parent absent de la page) affichés à la racine.
    const known = new Set(flat.map((row) => row.item.id));
    for (const item of items) {
      if (item.parentId && !known.has(item.parentId) && !flat.some((r) => r.item.id === item.id)) {
        flat.push({ item, depth: 0 });
      }
    }
    return flat;
  }, [items]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (item: WorkItem) => {
    setEditing(item);
    setForm(emptyForm(item));
    setFormError(null);
    setFormOpen(true);
  };

  const openMove = (item: WorkItem) => {
    setMoveTarget(item);
    setMoveParentId(item.parentId ?? '');
    setMovePosition('0');
    setMoveError(null);
  };

  const reportSubmitError = (error: unknown) => {
    if (error instanceof ApiError && error.isConflict) {
      return 'Conflit avec une donnée existante.';
    }
    if (error instanceof ApiError && error.isForbidden) {
      return 'Vous n’avez pas les droits pour cette action.';
    }
    return 'L’opération a échoué. Réessayez.';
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
      const payload = {
        type: form.type,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        duration: form.duration ? Number(form.duration) : undefined,
        plannedStart: toDateTime(form.plannedStart),
        plannedEnd: toDateTime(form.plannedEnd),
        ...(editing ? { status: form.status } : {}),
      };
      if (editing) {
        await updateWorkItem(projectId, editing.id, {
          ...payload,
          status: form.status,
        });
      } else {
        await createWorkItem(projectId, {
          ...payload,
          type: form.type,
          parentId: form.parentId || undefined,
        });
      }
      setFormOpen(false);
      reload();
    } catch (error) {
      setFormError(reportSubmitError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMove = async () => {
    if (!moveTarget) return;
    setBusy(true);
    setMoveError(null);
    try {
      await moveWorkItem(projectId, moveTarget.id, {
        parentId: moveParentId || undefined,
        position: Number(movePosition) || 0,
      });
      setMoveTarget(null);
      reload();
    } catch (error) {
      setMoveError(reportSubmitError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setActionError(null);
    try {
      await deleteWorkItem(projectId, deleteTarget.id);
      setDeleteTarget(null);
      reload();
    } catch (error) {
      setActionError(reportSubmitError(error));
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  // Candidats parent : tous les items sauf l'élément édité et ses descendants.
  const descendantIds = (rootId: string): Set<string> => {
    const result = new Set<string>([rootId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const item of items) {
        if (item.parentId && result.has(item.parentId) && !result.has(item.id)) {
          result.add(item.id);
          grew = true;
        }
      }
    }
    return result;
  };
  const excludedParentIds = editing ? descendantIds(editing.id) : new Set<string>();
  const parentOptions = items.filter((item) => !excludedParentIds.has(item.id));

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">Découpage (WBS)</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter un élément
        </Button>
      </Stack>
      {actionError ? <Alert severity="error">{actionError}</Alert> : null}
      <AsyncSection
        state={state}
        emptyText="Aucun élément de découpage. Ajoutez la première tâche."
        forbiddenText="Vous n’avez pas les droits pour consulter le découpage."
        errorText="Le découpage n’a pas pu être chargé."
        onRetry={reload}
      >
        {() => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Nom</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Statut</TableCell>
                  <TableCell>Durée</TableCell>
                  <TableCell>Début prévu</TableCell>
                  <TableCell>Fin prévue</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map(({ item, depth }) => (
                  <TableRow key={item.id}>
                    <TableCell sx={{ pl: 1 + depth * 3 }}>
                      {depth > 0 ? '└ ' : ''}
                      {item.name}
                    </TableCell>
                    <TableCell>{TYPE_LABELS[item.type]}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        variant="outlined"
                        label={item.status}
                        color={STATUS_COLORS[item.status]}
                      />
                    </TableCell>
                    <TableCell>{item.duration ?? '—'}</TableCell>
                    <TableCell>
                      {item.plannedStart ? dayjs(item.plannedStart).format('DD/MM/YYYY') : '—'}
                    </TableCell>
                    <TableCell>
                      {item.plannedEnd ? dayjs(item.plannedEnd).format('DD/MM/YYYY') : '—'}
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(item)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Déplacer">
                        <IconButton size="small" onClick={() => openMove(item)}>
                          <IconifyIcon icon="material-symbols:drive-file-move-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(item)}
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

      {/* Création / édition */}
      <Dialog
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">
          {editing ? 'Modifier l’élément' : 'Nouvel élément'}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                select
                label="Parent"
                value={form.parentId}
                onChange={(event) => setForm({ ...form, parentId: event.target.value })}
                helperText="Laisser vide pour un élément racine."
              >
                <MenuItem value="">— Racine —</MenuItem>
                {parentOptions.map((item) => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.name}
                  </MenuItem>
                ))}
              </TextField>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Type"
                  value={form.type}
                  onChange={(event) =>
                    setForm({ ...form, type: event.target.value as WorkItemType })
                  }
                  sx={{ flex: 1 }}
                >
                  {WORK_ITEM_TYPES.map((type) => (
                    <MenuItem key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </MenuItem>
                  ))}
                </TextField>
                {editing ? (
                  <TextField
                    select
                    label="Statut"
                    value={form.status}
                    onChange={(event) =>
                      setForm({ ...form, status: event.target.value as WorkItemStatus })
                    }
                    sx={{ flex: 1 }}
                  >
                    {WORK_ITEM_STATUSES.map((status) => (
                      <MenuItem key={status} value={status}>
                        {status}
                      </MenuItem>
                    ))}
                  </TextField>
                ) : null}
              </Stack>
              <TextField
                required
                label="Nom"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
              <TextField
                label="Description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                multiline
                minRows={2}
              />
              <TextField
                label="Durée"
                type="number"
                value={form.duration}
                onChange={(event) => setForm({ ...form, duration: event.target.value })}
              />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Début prévu"
                  type="date"
                  value={form.plannedStart}
                  onChange={(event) => setForm({ ...form, plannedStart: event.target.value })}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ flex: 1 }}
                />
                <TextField
                  label="Fin prévue"
                  type="date"
                  value={form.plannedEnd}
                  onChange={(event) => setForm({ ...form, plannedEnd: event.target.value })}
                  slotProps={{ inputLabel: { shrink: true } }}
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

      {/* Déplacement */}
      <Dialog
        open={Boolean(moveTarget)}
        onClose={() => setMoveTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle component="h6">Déplacer « {moveTarget?.name} »</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {moveError ? <Alert severity="error">{moveError}</Alert> : null}
            <TextField
              select
              label="Nouveau parent"
              value={moveParentId}
              onChange={(event) => setMoveParentId(event.target.value)}
            >
              <MenuItem value="">— Racine —</MenuItem>
              {items
                .filter((item) => !(moveTarget && descendantIds(moveTarget.id).has(item.id)))
                .map((item) => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.name}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              label="Position"
              type="number"
              value={movePosition}
              onChange={(event) => setMovePosition(event.target.value)}
              helperText="Ordre parmi les frères (0 = premier)."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            variant="soft"
            color="neutral"
            onClick={() => setMoveTarget(null)}
            disabled={busy}
          >
            Annuler
          </Button>
          <Button variant="contained" onClick={() => void handleMove()} disabled={busy}>
            Déplacer
          </Button>
        </DialogActions>
      </Dialog>

      {/* Suppression */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Supprimer l’élément</DialogTitle>
        <DialogContent>
          <DialogContentText>
            « {deleteTarget?.name} » sera définitivement supprimé, ainsi que ses sous-éléments et
            dépendances associées.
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

export default WorkItemsSection;
