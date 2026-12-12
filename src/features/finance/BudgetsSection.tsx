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
  type Budget,
  type BudgetType,
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const BUDGET_TYPES: readonly BudgetType[] = ['INITIAL', 'REVISED', 'CONTINGENCY'];

const TYPE_LABELS: Record<BudgetType, string> = {
  INITIAL: 'Initial',
  REVISED: 'Révisé',
  CONTINGENCY: 'Contingence',
};

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');
const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);

interface BudgetsSectionProps {
  projectId: string;
}

interface BudgetFormState {
  type: BudgetType;
  currency: string;
  amount: string;
  periodStart: string;
  periodEnd: string;
}

const emptyForm = (budget?: Budget): BudgetFormState => ({
  type: budget?.type ?? 'INITIAL',
  currency: budget?.currency ?? 'EUR',
  amount: budget ? String(budget.amount) : '',
  periodStart: budget?.periodStart ? dayjs(budget.periodStart).format('YYYY-MM-DD') : '',
  periodEnd: budget?.periodEnd ? dayjs(budget.periodEnd).format('YYYY-MM-DD') : '',
});

// Section budgets : liste + création/édition/suppression.
const BudgetsSection = ({ projectId }: BudgetsSectionProps) => {
  const { state, reload } = useApiResource<Page<Budget>>(
    () => listBudgets(projectId, { page: 0, size: 500 }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [form, setForm] = useState<BudgetFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [busy, setBusy] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (budget: Budget) => {
    setEditing(budget);
    setForm(emptyForm(budget));
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!form.currency.trim() || !Number.isFinite(amount)) {
      setFormError('Devise et montant sont requis.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        type: form.type,
        currency: form.currency.trim().toUpperCase(),
        amount,
        ...(form.periodStart ? { periodStart: `${form.periodStart}T00:00:00` } : {}),
        ...(form.periodEnd ? { periodEnd: `${form.periodEnd}T23:59:59` } : {}),
      };
      if (editing) {
        await updateBudget(projectId, editing.id, body);
      } else {
        await createBudget(projectId, body);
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
      await deleteBudget(projectId, deleteTarget.id);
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
        <Typography variant="h6">Budgets</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter un budget
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucun budget."
        forbiddenText="Vous n’avez pas les droits pour consulter les budgets."
        errorText="Les budgets n’ont pas pu être chargés."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Type</TableCell>
                  <TableCell align="right">Montant</TableCell>
                  <TableCell>Période</TableCell>
                  <TableCell>Créé le</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((budget) => (
                  <TableRow key={budget.id}>
                    <TableCell>{TYPE_LABELS[budget.type]}</TableCell>
                    <TableCell align="right">
                      {formatAmount(budget.amount, budget.currency)}
                    </TableCell>
                    <TableCell>
                      {formatDate(budget.periodStart)} → {formatDate(budget.periodEnd)}
                    </TableCell>
                    <TableCell>{dayjs(budget.createdAt).format('DD/MM/YYYY')}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Modifier">
                        <IconButton size="small" onClick={() => openEdit(budget)}>
                          <IconifyIcon icon="material-symbols:edit-outline" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Supprimer">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteTarget(budget)}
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
          {editing ? 'Modifier le budget' : 'Nouveau budget'}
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
                onChange={(event) => setForm({ ...form, type: event.target.value as BudgetType })}
              >
                {BUDGET_TYPES.map((type) => (
                  <MenuItem key={type} value={type}>
                    {TYPE_LABELS[type]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                required
                label="Devise (ISO 4217)"
                value={form.currency}
                onChange={(event) => setForm({ ...form, currency: event.target.value })}
              />
              <TextField
                required
                label="Montant"
                type="number"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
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
        <DialogTitle>Supprimer le budget</DialogTitle>
        <DialogContent>
          <DialogContentText>Ce budget sera définitivement supprimé.</DialogContentText>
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

export default BudgetsSection;
