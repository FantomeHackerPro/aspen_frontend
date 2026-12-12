import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError } from 'services/http';
import {
  type AvailabilityStatus,
  type UserAvailability,
  type UserAvailabilityPutRequest,
  getMyAvailability,
  identityConfigured,
  listMyAvailabilityHistory,
  putMyAvailability,
} from 'services/identity/client';
import { AsyncSection } from 'components/common/AsyncSection';

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  AVAILABLE: 'Disponible',
  PARTIALLY_AVAILABLE: 'Partiellement disponible',
  BUSY: 'Occupé',
  UNAVAILABLE: 'Indisponible',
};

const AVAILABILITY_COLORS: Record<AvailabilityStatus, 'success' | 'warning' | 'error' | 'default'> =
  {
    AVAILABLE: 'success',
    PARTIALLY_AVAILABLE: 'warning',
    BUSY: 'error',
    UNAVAILABLE: 'default',
  };

interface AvailabilityFormDialogProps {
  open: boolean;
  current?: UserAvailability | null;
  onClose: () => void;
  onSaved: () => void;
}

const AvailabilityFormDialog = ({
  open,
  current,
  onClose,
  onSaved,
}: AvailabilityFormDialogProps) => {
  const [status, setStatus] = useState<AvailabilityStatus>('AVAILABLE');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [allocationPercent, setAllocationPercent] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStatus(current?.status ?? 'AVAILABLE');
    setStartDate(current?.startDate ? current.startDate.slice(0, 10) : '');
    setEndDate(current?.endDate ? current.endDate.slice(0, 10) : '');
    setAllocationPercent(
      current?.allocationPercent != null ? String(current.allocationPercent) : '',
    );
    setNote(current?.note ?? '');
    setError(null);
    setSubmitting(false);
  }, [open, current]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: UserAvailabilityPutRequest = {
      status,
      startDate,
      endDate: endDate || undefined,
      allocationPercent: allocationPercent ? Number(allocationPercent) : undefined,
      note: note || undefined,
    };
    try {
      await putMyAvailability(body);
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isValidationError
          ? 'Vérifiez le statut et les dates saisis.'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Déclarer ma disponibilité</DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Statut"
            value={status}
            onChange={(event) => setStatus(event.target.value as AvailabilityStatus)}
            fullWidth
            size="small"
            required
          >
            {(Object.keys(AVAILABILITY_LABELS) as AvailabilityStatus[]).map((value) => (
              <MenuItem key={value} value={value}>
                {AVAILABILITY_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Début"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              fullWidth
              size="small"
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="Fin"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              fullWidth
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
          <TextField
            label="Allocation (%)"
            type="number"
            value={allocationPercent}
            onChange={(event) => setAllocationPercent(event.target.value)}
            fullWidth
            size="small"
            inputProps={{ min: 0, max: 100 }}
          />
          <TextField
            label="Note (optionnel)"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            fullWidth
            size="small"
            multiline
            minRows={2}
          />
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Stack direction="row" justifyContent="flex-end" spacing={1}>
            <Button onClick={onClose} disabled={submitting}>
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

// Section « Disponibilité » : statut courant, historique et déclaration (PUT).
const AvailabilitySection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const availability = useApiResource<UserAvailability>(
    () => (identityConfigured ? getMyAvailability() : Promise.reject(new Error('unconfigured'))),
    [],
  );
  const history = useApiResource<UserAvailability[]>(
    () =>
      identityConfigured ? listMyAvailabilityHistory() : Promise.reject(new Error('unconfigured')),
    [],
  );

  const current = availability.state.status === 'ready' ? availability.state.data : null;

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {current ? AVAILABILITY_LABELS[current.status] : ' '}
        </Typography>
        <Button variant="contained" size="small" onClick={() => setDialogOpen(true)}>
          Modifier
        </Button>
      </Stack>
      {feedback ? (
        <Alert severity="error" onClose={() => setFeedback(null)}>
          {feedback}
        </Alert>
      ) : null}
      <AsyncSection
        state={availability.state}
        emptyText="Aucune disponibilité déclarée."
        forbiddenText="Vous n’avez pas accès à votre disponibilité."
        errorText="La disponibilité n’a pas pu être chargée."
        onRetry={availability.reload}
      >
        {(data) => (
          <Stack spacing={1}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
              <Chip
                label={AVAILABILITY_LABELS[data.status]}
                color={AVAILABILITY_COLORS[data.status]}
                variant="outlined"
              />
              {data.startDate ? (
                <Typography variant="body2">
                  {data.startDate.slice(0, 10)} → {data.endDate?.slice(0, 10) ?? '…'}
                </Typography>
              ) : null}
              {data.allocationPercent != null ? (
                <Typography variant="body2">{data.allocationPercent} %</Typography>
              ) : null}
            </Stack>
            {data.note ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {data.note}
              </Typography>
            ) : null}
          </Stack>
        )}
      </AsyncSection>

      <Typography variant="subtitle2">Historique</Typography>
      <AsyncSection
        state={history.state}
        emptyText="Aucun historique."
        forbiddenText="Historique indisponible."
        errorText="L’historique n’a pas pu être chargé."
        onRetry={history.reload}
        isEmpty={(data) => data.length === 0}
      >
        {(data) => (
          <Stack spacing={0.5}>
            {data.slice(0, 10).map((entry) => (
              <Stack key={entry.id} direction="row" spacing={1} alignItems="center">
                <Chip size="small" label={AVAILABILITY_LABELS[entry.status]} variant="outlined" />
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {entry.startDate?.slice(0, 10) ?? '—'} → {entry.endDate?.slice(0, 10) ?? '…'}
                  {entry.currentEntry ? ' · actuelle' : ''}
                </Typography>
              </Stack>
            ))}
          </Stack>
        )}
      </AsyncSection>

      <AvailabilityFormDialog
        open={dialogOpen}
        current={current}
        onClose={() => setDialogOpen(false)}
        onSaved={() => {
          availability.reload();
          history.reload();
        }}
      />
    </Stack>
  );
};

export default AvailabilitySection;
