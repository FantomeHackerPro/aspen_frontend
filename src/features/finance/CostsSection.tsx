import { FormEvent, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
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
  type CostCategory,
  type CostRecord,
  type Resource,
  type WorkItem,
  createCost,
  deleteCost,
  listCosts,
  listResources,
  listWorkItems,
  updateCost,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const COST_CATEGORIES: readonly CostCategory[] = [
  'LABOR',
  'MATERIAL',
  'EQUIPMENT',
  'SUBCONTRACTING',
  'OTHER',
];

const CATEGORY_LABELS: Record<CostCategory, string> = {
  LABOR: 'Main-d’œuvre',
  MATERIAL: 'Matériaux',
  EQUIPMENT: 'Équipement',
  SUBCONTRACTING: 'Sous-traitance',
  OTHER: 'Autre',
};

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');
const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);

interface CostsSectionProps {
  projectId: string;
}

interface CostFormState {
  category: CostCategory;
  amount: string;
  currency: string;
  planned: boolean;
  recordDate: string;
  workItemId: string;
  resourceId: string;
  source: string;
}

const emptyForm = (cost?: CostRecord): CostFormState => ({
  category: cost?.category ?? 'LABOR',
  amount: cost ? String(cost.amount) : '',
  currency: cost?.currency ?? 'EUR',
  planned: cost?.planned ?? false,
  recordDate: cost?.recordDate ? dayjs(cost.recordDate).format('YYYY-MM-DD') : '',
  workItemId: cost?.workItemId ?? '',
  resourceId: cost?.resourceId ?? '',
  source: cost?.source ?? '',
});

// Section coûts : liste + création/édition/suppression (prévu vs réalisé).
const CostsSection = ({ projectId }: CostsSectionProps) => {
  const { state, reload } = useApiResource<Page<CostRecord>>(
    () => listCosts(projectId, { page: 0, size: 500 }),
    [projectId],
  );
  const { state: workItemsState } = useApiResource<Page<WorkItem>>(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );
  const { state: resourcesState } = useApiResource<Page<Resource>>(
    () => listResources(projectId, { page: 0, size: 500 }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CostRecord | null>(null);
  const [form, setForm] = useState<CostFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CostRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const workItems = useMemo(
    () => (workItemsState.status === 'ready' ? workItemsState.data.items : []),
    [workItemsState],
  );
  const resources = useMemo(
    () => (resourcesState.status === 'ready' ? resourcesState.data.items : []),
    [resourcesState],
  );
  const workItemNames = useMemo(
    () => new Map(workItems.map((item) => [item.id, item.name])),
    [workItems],
  );
  const resourceNames = useMemo(
    () => new Map(resources.map((resource) => [resource.id, resource.name])),
    [resources],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (cost: CostRecord) => {
    setEditing(cost);
    setForm(emptyForm(cost));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setFormError('Le montant doit être un nombre positif.');
      return;
    }
    if (!form.recordDate) {
      setFormError('La date d’enregistrement est requise.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        category: form.category,
        amount,
        planned: form.planned,
        recordDate: `${form.recordDate}T00:00:00`,
        currency: form.currency.trim().toUpperCase() || 'EUR',
        ...(form.workItemId ? { workItemId: form.workItemId } : {}),
        ...(form.resourceId ? { resourceId: form.resourceId } : {}),
        ...(form.source.trim() ? { source: form.source.trim() } : {}),
      };
      if (editing) {
        await updateCost(projectId, editing.id, body);
      } else {
        await createCost(projectId, body);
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
      await deleteCost(projectId, deleteTarget.id);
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
        <Typography variant="h6">Coûts</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter un coût
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucun coût enregistré."
        forbiddenText="Vous n’avez pas les droits pour consulter les coûts."
        errorText="Les coûts n’ont pas pu être chargés."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Catégorie</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell align="right">Montant</TableCell>
                  <TableCell>Élément / Ressource</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Source</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((cost) => (
                  <TableRow key={cost.id}>
                    <TableCell>{CATEGORY_LABELS[cost.category]}</TableCell>
                    <TableCell>
                      <Chip
                        label={cost.planned ? 'Prévu' : 'Réalisé'}
                        color={cost.planned ? 'default' : 'primary'}
                        size="small"
                        variant={cost.planned ? 'outlined' : 'filled'}
                      />
                    </TableCell>
                    <TableCell align="right">{formatAmount(cost.amount, cost.currency)}</TableCell>
                    <TableCell>
                      {cost.workItemId ? (workItemNames.get(cost.workItemId) ?? '—') : '—'}
                      {cost.resourceId
                        ? ` · ${resourceNames.get(cost.resourceId) ?? cost.resourceId}`
                        : ''}
                    </TableCell>
                    <TableCell>{formatDate(cost.recordDate)}</TableCell>
                    <TableCell>{cost.source ?? '—'}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(cost)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(cost)}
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
        <DialogTitle component="h6">{editing ? 'Modifier le coût' : 'Nouveau coût'}</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                select
                required
                label="Catégorie"
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value as CostCategory })
                }
              >
                {COST_CATEGORIES.map((category) => (
                  <MenuItem key={category} value={category}>
                    {CATEGORY_LABELS[category]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                required
                label="Montant"
                type="number"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
              />
              <TextField
                required
                label="Devise (ISO 4217)"
                value={form.currency}
                onChange={(event) => setForm({ ...form, currency: event.target.value })}
              />
              <TextField
                required
                label="Date d’enregistrement"
                type="date"
                value={form.recordDate}
                onChange={(event) => setForm({ ...form, recordDate: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={form.planned}
                    onChange={(event) => setForm({ ...form, planned: event.target.checked })}
                  />
                }
                label="Coût prévu (non réalisé)"
              />
              <TextField
                select
                label="Élément du WBS (optionnel)"
                value={form.workItemId}
                onChange={(event) => setForm({ ...form, workItemId: event.target.value })}
              >
                <MenuItem value="">Aucun</MenuItem>
                {workItems.map((item) => (
                  <MenuItem key={item.id} value={item.id}>
                    {item.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Ressource (optionnel)"
                value={form.resourceId}
                onChange={(event) => setForm({ ...form, resourceId: event.target.value })}
              >
                <MenuItem value="">Aucune</MenuItem>
                {resources.map((resource) => (
                  <MenuItem key={resource.id} value={resource.id}>
                    {resource.name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Source"
                value={form.source}
                onChange={(event) => setForm({ ...form, source: event.target.value })}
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
        <DialogTitle>Supprimer le coût</DialogTitle>
        <DialogContent>
          <DialogContentText>Ce coût sera définitivement supprimé.</DialogContentText>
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

export default CostsSection;
