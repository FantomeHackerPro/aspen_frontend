import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError } from 'services/http';
import {
  type Education,
  type EducationCreateRequest,
  type EducationStatus,
  addMyEducation,
  deleteMyEducation,
  identityConfigured,
  listMyEducations,
  updateMyEducation,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const EDUCATION_STATUSES: readonly EducationStatus[] = ['COMPLETED', 'IN_PROGRESS', 'INCOMPLETE'];

const EDUCATION_STATUS_LABELS: Record<EducationStatus, string> = {
  COMPLETED: 'Terminée',
  IN_PROGRESS: 'En cours',
  INCOMPLETE: 'Incomplète',
};

const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : '');

interface EducationFormDialogProps {
  open: boolean;
  education?: Education | null;
  onClose: () => void;
  onSaved: () => void;
}

const EducationFormDialog = ({ open, education, onClose, onSaved }: EducationFormDialogProps) => {
  const isEdit = Boolean(education);
  const [institution, setInstitution] = useState('');
  const [degree, setDegree] = useState('');
  const [fieldOfStudy, setFieldOfStudy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<EducationStatus>('COMPLETED');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setInstitution(education?.institution ?? '');
    setDegree(education?.degree ?? '');
    setFieldOfStudy(education?.fieldOfStudy ?? '');
    setStartDate(toDateInput(education?.startDate));
    setEndDate(toDateInput(education?.endDate));
    setStatus(education?.status ?? 'COMPLETED');
    setError(null);
    setSubmitting(false);
  }, [open, education]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: EducationCreateRequest = {
      institution,
      degree,
      fieldOfStudy: fieldOfStudy || undefined,
      startDate,
      endDate: endDate || undefined,
      status,
    };
    try {
      if (isEdit && education) {
        await updateMyEducation(education.id, body);
      } else {
        await addMyEducation(body);
      }
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isValidationError
          ? 'Vérifiez les champs obligatoires (institution, diplôme, date de début).'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Modifier la formation' : 'Ajouter une formation'}</DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Institution"
            value={institution}
            onChange={(event) => setInstitution(event.target.value)}
            fullWidth
            size="small"
            required
          />
          <TextField
            label="Diplôme"
            value={degree}
            onChange={(event) => setDegree(event.target.value)}
            fullWidth
            size="small"
            required
          />
          <TextField
            label="Domaine d’études (optionnel)"
            value={fieldOfStudy}
            onChange={(event) => setFieldOfStudy(event.target.value)}
            fullWidth
            size="small"
          />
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
            select
            label="Statut"
            value={status}
            onChange={(event) => setStatus(event.target.value as EducationStatus)}
            fullWidth
            size="small"
            required
          >
            {EDUCATION_STATUSES.map((value) => (
              <MenuItem key={value} value={value}>
                {EDUCATION_STATUS_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Stack direction="row" justifyContent="flex-end" spacing={1}>
            <Button onClick={onClose} disabled={submitting}>
              Annuler
            </Button>
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Ajouter'}
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

// Section « Formations » (CRUD).
const EducationsSection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Education | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const educations = useApiResource<Education[]>(
    () => (identityConfigured ? listMyEducations(true) : Promise.reject(new Error('unconfigured'))),
    [],
  );

  const handleDelete = async (education: Education) => {
    try {
      await deleteMyEducation(education.id);
      educations.reload();
    } catch {
      setFeedback('La formation n’a pas pu être supprimée.');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {educations.state.status === 'ready'
            ? `${educations.state.data.filter((e) => !e.archived).length} formation(s)`
            : ' '}
        </Typography>
        <Button variant="contained" size="small" onClick={() => setDialogOpen(true)}>
          Ajouter
        </Button>
      </Stack>
      {feedback ? (
        <Alert severity="error" onClose={() => setFeedback(null)}>
          {feedback}
        </Alert>
      ) : null}
      <AsyncSection
        state={educations.state}
        emptyText="Aucune formation déclarée."
        forbiddenText="Vous n’avez pas accès à vos formations."
        errorText="Les formations n’ont pas pu être chargées."
        onRetry={educations.reload}
        isEmpty={(data) => data.filter((e) => !e.archived).length === 0}
      >
        {(data) => (
          <Stack spacing={1}>
            {data
              .filter((education) => !education.archived)
              .map((education) => (
                <Stack
                  key={education.id}
                  direction="row"
                  spacing={1}
                  alignItems="flex-start"
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {education.degree} — {education.institution}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {[
                        education.fieldOfStudy,
                        education.startDate?.slice(0, 7),
                        education.endDate?.slice(0, 7),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={EDUCATION_STATUS_LABELS[education.status]}
                    variant="outlined"
                  />
                  <IconButton
                    size="small"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditing(education);
                      setDialogOpen(true);
                    }}
                  >
                    <IconifyIcon icon="material-symbols:edit-outline" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(education)}
                  >
                    <IconifyIcon icon="material-symbols:delete-outline" />
                  </IconButton>
                </Stack>
              ))}
          </Stack>
        )}
      </AsyncSection>
      <EducationFormDialog
        open={dialogOpen}
        education={editing}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          educations.reload();
          setEditing(null);
        }}
      />
    </Stack>
  );
};

export default EducationsSection;
