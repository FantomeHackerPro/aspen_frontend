import { FormEvent, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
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
  type LoadConflict,
  type OverloadException,
  type Resource,
  createOverloadException,
  listLoadConflicts,
  listOverloadExceptions,
  listResources,
} from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

interface OverloadSectionProps {
  projectId: string;
}

interface ExceptionFormState {
  resourceId: string;
  periodStart: string;
  periodEnd: string;
  reason: string;
}

const emptyForm = (): ExceptionFormState => ({
  resourceId: '',
  periodStart: '',
  periodEnd: '',
  reason: '',
});

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

// Section surcharge : conflits de charge calculés + exceptions confirmées.
const OverloadSection = ({ projectId }: OverloadSectionProps) => {
  const { state: conflictsState, reload: reloadConflicts } = useApiResource<LoadConflict[]>(
    () => listLoadConflicts(projectId),
    [projectId],
  );
  const { state: exceptionsState, reload: reloadExceptions } = useApiResource<
    Page<OverloadException>
  >(() => listOverloadExceptions(projectId, { page: 0, size: 500 }), [projectId]);
  const { state: resourcesState } = useApiResource<Page<Resource>>(
    () => listResources(projectId, { page: 0, size: 500 }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ExceptionFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resources = resourcesState.status === 'ready' ? resourcesState.data.items : [];
  const resourceNames = useMemo(
    () => new Map(resources.map((resource) => [resource.id, resource.name])),
    [resources],
  );

  const reload = () => {
    reloadConflicts();
    reloadExceptions();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.resourceId || !form.periodStart || !form.periodEnd) {
      setFormError('Ressource et période sont requises.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await createOverloadException(projectId, {
        resourceId: form.resourceId,
        periodStart: `${form.periodStart}T00:00:00`,
        periodEnd: `${form.periodEnd}T23:59:59`,
        ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
      });
      setFormOpen(false);
      setForm(emptyForm());
      reload();
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.isForbidden
          ? 'Vous n’avez pas les droits pour cette action.'
          : 'La création a échoué. Réessayez.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Conflits de charge</Typography>
        </Stack>
        <AsyncSection
          state={conflictsState}
          emptyText="Aucun conflit de charge détecté."
          forbiddenText="Vous n’avez pas les droits pour consulter les conflits de charge."
          errorText="Les conflits de charge n’ont pas pu être chargés."
          onRetry={reloadConflicts}
          isEmpty={(conflicts) => conflicts.length === 0}
        >
          {(conflicts) => (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Ressource</TableCell>
                    <TableCell>Période</TableCell>
                    <TableCell align="right">Charge / Capacité</TableCell>
                    <TableCell>Suggestions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {conflicts.map((conflict) => (
                    <TableRow key={`${conflict.resourceId}-${conflict.periodStart ?? ''}`}>
                      <TableCell>
                        {conflict.resourceName ??
                          resourceNames.get(conflict.resourceId) ??
                          conflict.resourceId}
                        {conflict.overloaded ? (
                          <Chip label="Surchargée" color="error" size="small" sx={{ ml: 1 }} />
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {formatDate(conflict.periodStart)} → {formatDate(conflict.periodEnd)}
                      </TableCell>
                      <TableCell align="right">
                        {conflict.assignedUnits ?? '—'} / {conflict.capacity ?? '—'}
                      </TableCell>
                      <TableCell>
                        {conflict.suggestions.length > 0 ? conflict.suggestions.join(' · ') : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </AsyncSection>
      </Stack>

      <Stack spacing={1}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h6">Exceptions de surcharge</Typography>
          <Button
            variant="contained"
            size="small"
            onClick={() => {
              setForm(emptyForm());
              setFormError(null);
              setFormOpen(true);
            }}
          >
            Nouvelle exception
          </Button>
        </Stack>
        <AsyncSection
          state={exceptionsState}
          emptyText="Aucune exception de surcharge."
          forbiddenText="Vous n’avez pas les droits pour consulter les exceptions."
          errorText="Les exceptions n’ont pas pu être chargées."
          onRetry={reloadExceptions}
        >
          {(page) => (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Ressource</TableCell>
                    <TableCell>Période</TableCell>
                    <TableCell>Motif</TableCell>
                    <TableCell>Confirmée le</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {page.items.map((exception) => (
                    <TableRow key={exception.id}>
                      <TableCell>
                        {resourceNames.get(exception.resourceId) ?? exception.resourceId}
                      </TableCell>
                      <TableCell>
                        {formatDate(exception.periodStart)} → {formatDate(exception.periodEnd)}
                      </TableCell>
                      <TableCell>{exception.reason ?? '—'}</TableCell>
                      <TableCell>{formatDate(exception.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </AsyncSection>
      </Stack>

      <Dialog
        open={formOpen}
        onClose={submitting ? undefined : () => setFormOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle component="h6">Nouvelle exception de surcharge</DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <FormControl required size="small" fullWidth>
                <InputLabel>Ressource</InputLabel>
                <Select
                  label="Ressource"
                  value={form.resourceId}
                  onChange={(event) => setForm({ ...form, resourceId: event.target.value })}
                >
                  {resources.map((resource) => (
                    <MenuItem key={resource.id} value={resource.id}>
                      {resource.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                required
                label="Début de période"
                type="date"
                value={form.periodStart}
                onChange={(event) => setForm({ ...form, periodStart: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                required
                label="Fin de période"
                type="date"
                value={form.periodEnd}
                onChange={(event) => setForm({ ...form, periodEnd: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label="Motif"
                multiline
                minRows={2}
                value={form.reason}
                onChange={(event) => setForm({ ...form, reason: event.target.value })}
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
              {submitting ? 'Enregistrement…' : 'Créer'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
};

export default OverloadSection;
