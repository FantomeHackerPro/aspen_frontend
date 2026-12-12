import { FormEvent, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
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
  type Calendar,
  type CalendarException,
  type CalendarScope,
  createCalendar,
  createCalendarException,
  deleteCalendar,
  deleteCalendarException,
  listCalendarExceptions,
  listCalendars,
  updateCalendar,
} from 'services/project-management/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const CALENDAR_SCOPES: readonly CalendarScope[] = ['PROJECT', 'TEAM', 'RESOURCE'];

const SCOPE_LABELS: Record<CalendarScope, string> = {
  PROJECT: 'Projet',
  TEAM: 'Équipe',
  RESOURCE: 'Ressource',
};

interface CalendarsSectionProps {
  projectId: string;
}

interface CalendarFormState {
  scope: CalendarScope;
  scopeRefId: string;
  timezone: string;
}

const emptyForm = (calendar?: Calendar): CalendarFormState => ({
  scope: calendar?.scope ?? 'PROJECT',
  scopeRefId: calendar?.scopeRefId ?? '',
  timezone: calendar?.timezone ?? 'Europe/Paris',
});

interface ExceptionFormState {
  periodStart: string;
  periodEnd: string;
  type: string;
}

const emptyExceptionForm = (): ExceptionFormState => ({
  periodStart: '',
  periodEnd: '',
  type: 'HOLIDAY',
});

// Section calendriers : CRUD + exceptions (jours fériés, fermetures) par calendrier.
const CalendarsSection = ({ projectId }: CalendarsSectionProps) => {
  const { state, reload } = useApiResource<Page<Calendar>>(
    () => listCalendars(projectId, { page: 0, size: 200 }),
    [projectId],
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Calendar | null>(null);
  const [form, setForm] = useState<CalendarFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Calendar | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [exceptionForm, setExceptionForm] = useState<ExceptionFormState>(emptyExceptionForm());
  const [exceptionError, setExceptionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (calendar: Calendar) => {
    setEditing(calendar);
    setForm(emptyForm(calendar));
    setFormError(null);
    setFormOpen(true);
  };

  const reportError = (error: unknown) =>
    error instanceof ApiError && error.isForbidden
      ? 'Vous n’avez pas les droits pour cette action.'
      : 'L’opération a échoué. Réessayez.';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.timezone.trim()) {
      setFormError('Le fuseau horaire est requis.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body = {
        scope: form.scope,
        scopeRefId: form.scopeRefId || undefined,
        timezone: form.timezone.trim(),
      };
      if (editing) {
        await updateCalendar(projectId, editing.id, {
          scopeRefId: form.scopeRefId || undefined,
          timezone: form.timezone.trim(),
        });
      } else {
        await createCalendar(projectId, body);
      }
      setFormOpen(false);
      reload();
    } catch (error) {
      setFormError(reportError(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteCalendar(projectId, deleteTarget.id);
      setDeleteTarget(null);
      if (expandedId === deleteTarget.id) setExpandedId(null);
      reload();
    } catch {
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  const handleAddException = async (calendarId: string) => {
    if (!exceptionForm.periodStart || !exceptionForm.periodEnd || !exceptionForm.type.trim()) {
      setExceptionError('Période et type requis.');
      return;
    }
    setBusy(true);
    setExceptionError(null);
    try {
      await createCalendarException(projectId, calendarId, {
        periodStart: `${exceptionForm.periodStart}T00:00:00`,
        periodEnd: `${exceptionForm.periodEnd}T00:00:00`,
        type: exceptionForm.type.trim(),
      });
      setExceptionForm(emptyExceptionForm());
      reloadExceptions();
    } catch (error) {
      setExceptionError(reportError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteException = async (calendarId: string, exceptionId: string) => {
    setBusy(true);
    try {
      await deleteCalendarException(projectId, calendarId, exceptionId);
      reloadExceptions();
    } catch {
      // l'état d'erreur est géré au niveau section
    } finally {
      setBusy(false);
    }
  };

  // Les exceptions sont rechargées via un remount de la sous-section (clé = calendarId).
  const [exceptionsVersion, setExceptionsVersion] = useState(0);
  const reloadExceptions = () => setExceptionsVersion((v) => v + 1);

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">Calendriers</Typography>
        <Button variant="contained" size="small" onClick={openCreate}>
          Ajouter un calendrier
        </Button>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucun calendrier."
        forbiddenText="Vous n’avez pas les droits pour consulter les calendriers."
        errorText="Les calendriers n’ont pas pu être chargés."
        onRetry={reload}
      >
        {(page) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell />
                  <TableCell>Portée</TableCell>
                  <TableCell>Référence</TableCell>
                  <TableCell>Fuseau</TableCell>
                  <TableCell align="right" />
                </TableRow>
              </TableHead>
              <TableBody>
                {page.items.map((calendar) => (
                  <CalendarRow
                    key={`${calendar.id}-${exceptionsVersion}`}
                    projectId={projectId}
                    calendar={calendar}
                    expanded={expandedId === calendar.id}
                    onToggle={() => setExpandedId(expandedId === calendar.id ? null : calendar.id)}
                    exceptionForm={exceptionForm}
                    setExceptionForm={setExceptionForm}
                    exceptionError={exceptionError}
                    busy={busy}
                    onAddException={() => void handleAddException(calendar.id)}
                    onDeleteException={(exceptionId) =>
                      void handleDeleteException(calendar.id, exceptionId)
                    }
                    onEdit={() => openEdit(calendar)}
                    onDelete={() => setDeleteTarget(calendar)}
                  />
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
          {editing ? 'Modifier le calendrier' : 'Nouveau calendrier'}
        </DialogTitle>
        <form onSubmit={handleSubmit}>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              {!editing ? (
                <TextField
                  select
                  label="Portée"
                  value={form.scope}
                  onChange={(event) =>
                    setForm({ ...form, scope: event.target.value as CalendarScope })
                  }
                >
                  {CALENDAR_SCOPES.map((scope) => (
                    <MenuItem key={scope} value={scope}>
                      {SCOPE_LABELS[scope]}
                    </MenuItem>
                  ))}
                </TextField>
              ) : null}
              <TextField
                label="Référence (ID, optionnel)"
                value={form.scopeRefId}
                onChange={(event) => setForm({ ...form, scopeRefId: event.target.value })}
                helperText="Identifiant de l'équipe ou de la ressource selon la portée."
              />
              <TextField
                required
                label="Fuseau horaire"
                value={form.timezone}
                onChange={(event) => setForm({ ...form, timezone: event.target.value })}
                placeholder="Europe/Paris"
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
        <DialogTitle>Supprimer le calendrier</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            « {deleteTarget?.timezone} » sera définitivement supprimé avec ses exceptions.
          </Typography>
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

// Ligne expandable : données du calendrier + exceptions chargées à la demande.
interface CalendarRowProps {
  projectId: string;
  calendar: Calendar;
  expanded: boolean;
  onToggle: () => void;
  exceptionForm: ExceptionFormState;
  setExceptionForm: (form: ExceptionFormState) => void;
  exceptionError: string | null;
  busy: boolean;
  onAddException: () => void;
  onDeleteException: (exceptionId: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}

const CalendarRow = ({
  projectId,
  calendar,
  expanded,
  onToggle,
  exceptionForm,
  setExceptionForm,
  exceptionError,
  busy,
  onAddException,
  onDeleteException,
  onEdit,
  onDelete,
}: CalendarRowProps) => {
  const { state, reload } = useApiResource<Page<CalendarException>>(
    () =>
      expanded
        ? listCalendarExceptions(projectId, calendar.id, { page: 0, size: 200 })
        : Promise.resolve({
            items: [],
            page: 0,
            size: 0,
            totalElements: 0,
            totalPages: 0,
            first: true,
            last: true,
          }),
    [projectId, calendar.id, expanded],
  );

  return (
    <>
      <TableRow>
        <TableCell width={40}>
          <IconButton size="small" onClick={onToggle}>
            <IconifyIcon
              icon={expanded ? 'material-symbols:expand-less' : 'material-symbols:expand-more'}
            />
          </IconButton>
        </TableCell>
        <TableCell>{SCOPE_LABELS[calendar.scope]}</TableCell>
        <TableCell sx={{ fontFamily: 'monospace', fontSize: 12 }}>
          {calendar.scopeRefId ?? '—'}
        </TableCell>
        <TableCell>{calendar.timezone}</TableCell>
        <TableCell align="right">
          <Tooltip title="Modifier">
            <IconButton size="small" onClick={onEdit}>
              <IconifyIcon icon="material-symbols:edit-outline" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Supprimer">
            <IconButton size="small" color="error" onClick={onDelete}>
              <IconifyIcon icon="material-symbols:delete-outline" />
            </IconButton>
          </Tooltip>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={5} sx={{ py: 0, borderBottom: expanded ? undefined : 0 }}>
          <Collapse in={expanded} unmountOnExit>
            <Box sx={{ py: 2, pl: 6 }}>
              <Stack spacing={2}>
                <Typography variant="subtitle2">Exceptions</Typography>
                {state.status === 'loading' ? (
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    Chargement…
                  </Typography>
                ) : state.status === 'error' ? (
                  <Alert
                    severity="error"
                    action={
                      <Button color="inherit" size="small" onClick={reload}>
                        Réessayer
                      </Button>
                    }
                  >
                    Les exceptions n’ont pas pu être chargées.
                  </Alert>
                ) : state.data.items.length === 0 ? (
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    Aucune exception.
                  </Typography>
                ) : (
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Type</TableCell>
                        <TableCell>Début</TableCell>
                        <TableCell>Fin</TableCell>
                        <TableCell align="right" />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {state.data.items.map((exception) => (
                        <TableRow key={exception.id}>
                          <TableCell>
                            <Chip size="small" variant="outlined" label={exception.type} />
                          </TableCell>
                          <TableCell>
                            {dayjs(exception.periodStart).format('DD/MM/YYYY HH:mm')}
                          </TableCell>
                          <TableCell>
                            {dayjs(exception.periodEnd).format('DD/MM/YYYY HH:mm')}
                          </TableCell>
                          <TableCell align="right">
                            <IconButton
                              size="small"
                              color="error"
                              disabled={busy}
                              onClick={() => onDeleteException(exception.id)}
                            >
                              <IconifyIcon icon="material-symbols:delete-outline" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                <Stack
                  component="form"
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1}
                  onSubmit={(event) => {
                    event.preventDefault();
                    onAddException();
                  }}
                >
                  {exceptionError ? (
                    <Alert severity="error" sx={{ width: 1 }}>
                      {exceptionError}
                    </Alert>
                  ) : null}
                  <TextField
                    size="small"
                    label="Type"
                    value={exceptionForm.type}
                    onChange={(event) =>
                      setExceptionForm({ ...exceptionForm, type: event.target.value })
                    }
                    sx={{ flex: 1 }}
                  />
                  <TextField
                    size="small"
                    label="Début"
                    type="date"
                    value={exceptionForm.periodStart}
                    onChange={(event) =>
                      setExceptionForm({ ...exceptionForm, periodStart: event.target.value })
                    }
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  <TextField
                    size="small"
                    label="Fin"
                    type="date"
                    value={exceptionForm.periodEnd}
                    onChange={(event) =>
                      setExceptionForm({ ...exceptionForm, periodEnd: event.target.value })
                    }
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  <Button type="submit" variant="contained" size="small" disabled={busy}>
                    Ajouter
                  </Button>
                </Stack>
              </Stack>
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
};

export default CalendarsSection;
