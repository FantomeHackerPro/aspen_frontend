import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError } from 'services/http';
import {
  type ProfessionalExperience,
  type ProfessionalExperienceCreateRequest,
  addMyExperience,
  deleteMyExperience,
  identityConfigured,
  listMyExperiences,
  updateMyExperience,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : '');

interface ExperienceFormDialogProps {
  open: boolean;
  experience?: ProfessionalExperience | null;
  onClose: () => void;
  onSaved: () => void;
}

const ExperienceFormDialog = ({
  open,
  experience,
  onClose,
  onSaved,
}: ExperienceFormDialogProps) => {
  const isEdit = Boolean(experience);
  const [employer, setEmployer] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentRole, setCurrentRole] = useState(false);
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmployer(experience?.employer ?? '');
    setJobTitle(experience?.jobTitle ?? '');
    setStartDate(toDateInput(experience?.startDate));
    setEndDate(toDateInput(experience?.endDate));
    setCurrentRole(experience?.currentRole ?? false);
    setLocation(experience?.location ?? '');
    setDescription(experience?.description ?? '');
    setError(null);
    setSubmitting(false);
  }, [open, experience]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: ProfessionalExperienceCreateRequest = {
      employer,
      jobTitle,
      startDate,
      endDate: currentRole ? undefined : endDate || undefined,
      currentRole,
      location: location || undefined,
      description: description || undefined,
    };
    try {
      if (isEdit && experience) {
        await updateMyExperience(experience.id, body);
      } else {
        await addMyExperience(body);
      }
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isValidationError
          ? 'Vérifiez les champs obligatoires (employeur, poste, date de début).'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Modifier l’expérience' : 'Ajouter une expérience'}</DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Employeur"
            value={employer}
            onChange={(event) => setEmployer(event.target.value)}
            fullWidth
            size="small"
            required
          />
          <TextField
            label="Poste"
            value={jobTitle}
            onChange={(event) => setJobTitle(event.target.value)}
            fullWidth
            size="small"
            required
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
              disabled={currentRole}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
          <FormControlLabel
            control={
              <Checkbox
                checked={currentRole}
                onChange={(event) => setCurrentRole(event.target.checked)}
              />
            }
            label="Poste actuel"
          />
          <TextField
            label="Lieu (optionnel)"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            fullWidth
            size="small"
          />
          <TextField
            label="Description (optionnel)"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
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
              {submitting ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Ajouter'}
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

const formatPeriod = (start?: string | null, end?: string | null, current?: boolean) => {
  const startLabel = start ? start.slice(0, 7) : '—';
  const endLabel = current ? 'aujourd’hui' : end ? end.slice(0, 7) : '—';
  return `${startLabel} → ${endLabel}`;
};

// Section « Expériences professionnelles » (CRUD).
const ExperiencesSection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProfessionalExperience | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const experiences = useApiResource<ProfessionalExperience[]>(
    () =>
      identityConfigured ? listMyExperiences(true) : Promise.reject(new Error('unconfigured')),
    [],
  );

  const handleDelete = async (experience: ProfessionalExperience) => {
    try {
      await deleteMyExperience(experience.id);
      experiences.reload();
    } catch {
      setFeedback('L’expérience n’a pas pu être supprimée.');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {experiences.state.status === 'ready'
            ? `${experiences.state.data.filter((e) => !e.archived).length} expérience(s)`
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
        state={experiences.state}
        emptyText="Aucune expérience déclarée."
        forbiddenText="Vous n’avez pas accès à vos expériences."
        errorText="Les expériences n’ont pas pu être chargées."
        onRetry={experiences.reload}
        isEmpty={(data) => data.filter((e) => !e.archived).length === 0}
      >
        {(data) => (
          <Stack spacing={1}>
            {data
              .filter((experience) => !experience.archived)
              .map((experience) => (
                <Stack
                  key={experience.id}
                  direction="row"
                  spacing={1}
                  alignItems="flex-start"
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {experience.jobTitle} — {experience.employer}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {formatPeriod(
                        experience.startDate,
                        experience.endDate,
                        experience.currentRole,
                      )}
                      {experience.location ? ` · ${experience.location}` : ''}
                    </Typography>
                    {experience.description ? (
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary', display: 'block' }}
                      >
                        {experience.description}
                      </Typography>
                    ) : null}
                  </Box>
                  {experience.currentRole ? (
                    <Chip size="small" label="Actuel" color="success" variant="outlined" />
                  ) : null}
                  <IconButton
                    size="small"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditing(experience);
                      setDialogOpen(true);
                    }}
                  >
                    <IconifyIcon icon="material-symbols:edit-outline" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(experience)}
                  >
                    <IconifyIcon icon="material-symbols:delete-outline" />
                  </IconButton>
                </Stack>
              ))}
          </Stack>
        )}
      </AsyncSection>
      <ExperienceFormDialog
        open={dialogOpen}
        experience={editing}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          experiences.reload();
          setEditing(null);
        }}
      />
    </Stack>
  );
};

export default ExperiencesSection;
