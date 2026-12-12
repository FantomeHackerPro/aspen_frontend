import { FormEvent, useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Divider,
  MenuItem,
  Paper,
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
import { useApiResource } from 'hooks/useApiResource';
import paths from 'routes/paths';
import { ApiError } from 'services/http';
import {
  type UserPreferences,
  type VisibilityFieldKey,
  type VisibilityLevel,
  type VisibilityMap,
  getMyPreferences,
  getMyVisibility,
  identityConfigured,
  patchMyFieldVisibility,
  updateMyPreferences,
} from 'services/identity/client';
import { AsyncSection } from 'components/common/AsyncSection';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';

const LOCALES = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
];

const VISIBILITY_LEVELS: readonly VisibilityLevel[] = ['PRIVATE', 'ORGANIZATION', 'PROJECT'];

const VISIBILITY_LABELS: Record<VisibilityLevel, string> = {
  PRIVATE: 'Privé',
  ORGANIZATION: 'Organisation',
  PROJECT: 'Projet',
};

const FIELD_LABELS: Record<VisibilityFieldKey, string> = {
  PROFILE_OVERALL: 'Profil global',
  DISPLAY_NAME: 'Nom affiché',
  EMAIL: 'E-mail',
  PHONE_NUMBER: 'Téléphone',
  CONTACTS: 'Contacts',
  BIO: 'Bio',
  JOB_TITLE: 'Poste',
  AVATAR: 'Avatar',
  SKILLS: 'Compétences',
  CERTIFICATIONS: 'Certifications',
  LANGUAGES: 'Langues',
  EXPERIENCES: 'Expériences',
  EDUCATIONS: 'Formations',
  LINKS: 'Liens',
  AVAILABILITY: 'Disponibilité',
  CITY: 'Ville',
  COUNTRY: 'Pays',
};

const describeError = (error: unknown, fallback: string) =>
  error instanceof ApiError && error.isForbidden
    ? 'Vous n’avez pas les droits pour cette action.'
    : fallback;

const PreferencesPage = () => {
  const { state: prefsState, reload: reloadPrefs } = useApiResource<UserPreferences | null>(
    async () => (identityConfigured ? getMyPreferences() : null),
    [],
  );
  const { state: visibilityState, reload: reloadVisibility } = useApiResource<VisibilityMap | null>(
    async () => (identityConfigured ? getMyVisibility() : null),
    [],
  );

  const prefs = prefsState.status === 'ready' ? prefsState.data : null;

  const [locale, setLocale] = useState<string>('');
  const [feedback, setFeedback] = useState<{ severity: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Synchronise le formulaire locale quand les préférences arrivent.
  const effectiveLocale = locale || prefs?.preferredLocale || 'fr';

  const handleLocaleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      await updateMyPreferences({ preferredLocale: effectiveLocale });
      setLocale('');
      setFeedback({ severity: 'success', text: 'Préférences enregistrées.' });
      reloadPrefs();
    } catch (error) {
      setFeedback({
        severity: 'error',
        text: describeError(error, 'L’enregistrement a échoué. Réessayez.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVisibilityChange = async (fieldKey: VisibilityFieldKey, level: VisibilityLevel) => {
    setSavingKey(fieldKey);
    setFeedback(null);
    try {
      await patchMyFieldVisibility(fieldKey, level);
      setFeedback({ severity: 'success', text: 'Visibilité mise à jour.' });
      reloadVisibility();
    } catch (error) {
      setFeedback({
        severity: 'error',
        text: describeError(error, 'La mise à jour a échoué. Réessayez.'),
      });
    } finally {
      setSavingKey(null);
    }
  };

  if (!identityConfigured) {
    return (
      <Stack spacing={2}>
        <PageHeader
          title="Préférences"
          breadcrumb={[
            { label: 'Accueil', url: paths.app },
            { label: 'Préférences', active: true },
          ]}
        />
        <FeedbackState
          kind="info"
          title="Identity Service non configuré"
          description="L’API Identity n’est pas configurée pour cet environnement."
        />
      </Stack>
    );
  }

  return (
    <Stack direction="column" spacing={2} sx={{ overflow: 'auto' }}>
      <PageHeader
        title="Préférences"
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Préférences', active: true },
        ]}
      />
      {feedback ? <Alert severity={feedback.severity}>{feedback.text}</Alert> : null}

      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Général</Typography>
        <Divider sx={{ my: 1.5 }} />
        <Stack
          component="form"
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ sm: 'flex-end' }}
          onSubmit={handleLocaleSubmit}
        >
          <TextField
            select
            size="small"
            label="Langue préférée"
            value={effectiveLocale}
            onChange={(event) => setLocale(event.target.value)}
            sx={{ minWidth: 200 }}
          >
            {LOCALES.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
          {prefs?.notificationSyncStatus ? (
            <Chip
              size="small"
              variant="outlined"
              label={`Notifications : ${prefs.notificationSyncStatus === 'SYNCED' ? 'synchronisées' : 'service désactivé'}`}
            />
          ) : null}
        </Stack>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Visibilité de mon profil</Typography>
        <Divider sx={{ my: 1.5 }} />
        <AsyncSection
          state={visibilityState}
          emptyText="Aucune règle de visibilité."
          forbiddenText="Vous n’avez pas les droits pour consulter ces préférences."
          errorText="Les préférences de visibilité n’ont pas pu être chargées."
          onRetry={reloadVisibility}
          isEmpty={(map) => map === null || map.rules.length === 0}
        >
          {(map) =>
            map ? (
              <>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Visibilité globale :{' '}
                  <strong>
                    {VISIBILITY_LABELS[map.overallVisibility] ?? map.overallVisibility}
                  </strong>
                </Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Champ</TableCell>
                        <TableCell>Visibilité</TableCell>
                        <TableCell>Par défaut</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {map!.rules.map((rule) => (
                        <TableRow key={rule.fieldKey}>
                          <TableCell>{FIELD_LABELS[rule.fieldKey] ?? rule.fieldKey}</TableCell>
                          <TableCell>
                            <TextField
                              select
                              size="small"
                              value={rule.visibility}
                              disabled={savingKey === rule.fieldKey}
                              onChange={(event) =>
                                void handleVisibilityChange(
                                  rule.fieldKey,
                                  event.target.value as VisibilityLevel,
                                )
                              }
                              sx={{ minWidth: 160 }}
                            >
                              {VISIBILITY_LEVELS.map((level) => (
                                <MenuItem key={level} value={level}>
                                  {VISIBILITY_LABELS[level]}
                                </MenuItem>
                              ))}
                            </TextField>
                          </TableCell>
                          <TableCell>{rule.defaultApplied ? 'Oui' : 'Non'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            ) : null
          }
        </AsyncSection>
      </Paper>
    </Stack>
  );
};

export default PreferencesPage;
