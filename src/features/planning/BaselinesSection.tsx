import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError, type Page } from 'services/http';
import {
  type Baseline,
  approveBaseline,
  createBaseline,
  listBaselines,
} from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

const STATUS_COLORS: Record<Baseline['status'], 'warning' | 'success'> = {
  DRAFT: 'warning',
  APPROVED: 'success',
};

interface BaselinesSectionProps {
  projectId: string;
}

interface BaselineFormState {
  versionLabel: string;
  referenceDate: string;
}

const emptyForm = (): BaselineFormState => ({
  versionLabel: '',
  referenceDate: dayjs().format('YYYY-MM-DD'),
});

// Section baselines : création (version + date de référence) et approbation.
const BaselinesSection = ({ projectId }: BaselinesSectionProps) => {
  const { state, reload } = useApiResource<Page<Baseline>>(
    () => listBaselines(projectId, { page: 0, size: 200 }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<BaselineFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.versionLabel.trim()) {
      setFormError('Le libellé de version est requis.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createBaseline(projectId, {
        versionLabel: form.versionLabel.trim(),
        referenceDate: form.referenceDate ? `${form.referenceDate}T00:00:00` : undefined,
      });
      setFormOpen(false);
      setForm(emptyForm());
      reload();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour cette action.'
          : 'La création de la baseline a échoué. Réessayez.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (baseline: Baseline) => {
    setApprovingId(baseline.id);
    setActionError(null);
    try {
      await approveBaseline(projectId, baseline.id);
      reload();
    } catch (error) {
      setActionError(
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour approuver une baseline.'
          : 'L’approbation a échoué. Réessayez.',
      );
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">Baselines</Typography>
        <Button
          variant="contained"
          size="small"
          onClick={() => {
            setForm(emptyForm());
            setFormError(null);
            setFormOpen(true);
          }}
        >
          Nouvelle baseline
        </Button>
      </Stack>
      {actionError ? <Alert severity="error">{actionError}</Alert> : null}
      <AsyncSection
        state={state}
        emptyText="Aucune baseline."
        forbiddenText="Vous n’avez pas les droits pour consulter les baselines."
        errorText="Les baselines n’ont pas pu être chargées."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Version</TableCell>
                  <TableCell>Statut</TableCell>
                  <TableCell>Éléments</TableCell>
                  <TableCell>Date de référence</TableCell>
                  <TableCell>Créée le</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((baseline) => (
                  <TableRow key={baseline.id}>
                    <TableCell>{baseline.versionLabel}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        variant="outlined"
                        label={baseline.status}
                        color={STATUS_COLORS[baseline.status]}
                      />
                    </TableCell>
                    <TableCell>{baseline.itemCount}</TableCell>
                    <TableCell>{dayjs(baseline.referenceDate).format('DD/MM/YYYY')}</TableCell>
                    <TableCell>{dayjs(baseline.createdAt).format('DD/MM/YYYY')}</TableCell>
                    <TableCell align="right">
                      {baseline.status === 'DRAFT' ? (
                        <Button
                          size="small"
                          variant="soft"
                          disabled={approvingId === baseline.id}
                          onClick={() => void handleApprove(baseline)}
                        >
                          Approuver
                        </Button>
                      ) : null}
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
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle component="h6">Nouvelle baseline</DialogTitle>
        <form onSubmit={handleCreate}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                required
                label="Libellé de version"
                value={form.versionLabel}
                onChange={(event) => setForm({ ...form, versionLabel: event.target.value })}
                placeholder="v1.0"
              />
              <TextField
                label="Date de référence"
                type="date"
                value={form.referenceDate}
                onChange={(event) => setForm({ ...form, referenceDate: event.target.value })}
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
              {submitting ? 'Création…' : 'Créer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
};

export default BaselinesSection;
