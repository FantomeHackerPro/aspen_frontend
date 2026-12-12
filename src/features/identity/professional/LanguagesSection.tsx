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
  type LanguageCatalogEntry,
  type LanguageProficiency,
  type UserLanguage,
  addMyLanguage,
  deleteMyLanguage,
  identityConfigured,
  listLanguageCatalog,
  listMyLanguages,
  updateMyLanguage,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const PROFICIENCIES: readonly LanguageProficiency[] = [
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
  'C2',
  'NATIVE',
];

interface LanguageFormDialogProps {
  open: boolean;
  language?: UserLanguage | null;
  catalog: LanguageCatalogEntry[];
  onClose: () => void;
  onSaved: () => void;
}

const LanguageFormDialog = ({
  open,
  language,
  catalog,
  onClose,
  onSaved,
}: LanguageFormDialogProps) => {
  const isEdit = Boolean(language);
  const [languageId, setLanguageId] = useState('');
  const [isoCode, setIsoCode] = useState('');
  const [proficiency, setProficiency] = useState<LanguageProficiency>('B1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLanguageId(language?.languageId ?? '');
    setIsoCode(language?.isoCode ?? '');
    setProficiency(language?.proficiency ?? 'B1');
    setError(null);
    setSubmitting(false);
  }, [open, language]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body = {
      languageId: languageId || undefined,
      isoCode: isoCode || undefined,
      proficiency,
    };
    try {
      if (isEdit && language) {
        await updateMyLanguage(language.id, body);
      } else {
        await addMyLanguage(body);
      }
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isValidationError
          ? 'Sélectionnez une langue du catalogue ou saisissez un code ISO.'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{isEdit ? 'Modifier la langue' : 'Ajouter une langue'}</DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Langue du catalogue"
            value={languageId}
            onChange={(event) => setLanguageId(event.target.value)}
            fullWidth
            size="small"
          >
            <MenuItem value="">— Saisie manuelle —</MenuItem>
            {catalog.map((entry) => (
              <MenuItem key={entry.id} value={entry.id}>
                {entry.name ?? entry.isoCode ?? entry.id}
              </MenuItem>
            ))}
          </TextField>
          {!languageId ? (
            <TextField
              label="Code ISO (ex. fr, en)"
              value={isoCode}
              onChange={(event) => setIsoCode(event.target.value)}
              fullWidth
              size="small"
              required={!languageId}
            />
          ) : null}
          <TextField
            select
            label="Niveau"
            value={proficiency}
            onChange={(event) => setProficiency(event.target.value as LanguageProficiency)}
            fullWidth
            size="small"
            required
          >
            {PROFICIENCIES.map((value) => (
              <MenuItem key={value} value={value}>
                {value}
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

// Section « Langues » : langues parlées + niveau CECRL (CRUD).
const LanguagesSection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UserLanguage | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const languages = useApiResource<UserLanguage[]>(
    () => (identityConfigured ? listMyLanguages(true) : Promise.reject(new Error('unconfigured'))),
    [],
  );
  const catalog = useApiResource<LanguageCatalogEntry[]>(
    () => (identityConfigured ? listLanguageCatalog() : Promise.resolve([])),
    [],
  );

  const handleDelete = async (language: UserLanguage) => {
    try {
      await deleteMyLanguage(language.id);
      languages.reload();
    } catch {
      setFeedback('La langue n’a pas pu être supprimée.');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {languages.state.status === 'ready'
            ? `${languages.state.data.filter((l) => !l.archived).length} langue(s)`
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
        state={languages.state}
        emptyText="Aucune langue déclarée."
        forbiddenText="Vous n’avez pas accès à vos langues."
        errorText="Les langues n’ont pas pu être chargées."
        onRetry={languages.reload}
        isEmpty={(data) => data.filter((l) => !l.archived).length === 0}
      >
        {(data) => (
          <Stack spacing={1}>
            {data
              .filter((language) => !language.archived)
              .map((language) => (
                <Stack
                  key={language.id}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {language.languageName ?? language.isoCode ?? language.languageId ?? '—'}
                    </Typography>
                  </Box>
                  <Chip size="small" label={language.proficiency} variant="outlined" />
                  <IconButton
                    size="small"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditing(language);
                      setDialogOpen(true);
                    }}
                  >
                    <IconifyIcon icon="material-symbols:edit-outline" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(language)}
                  >
                    <IconifyIcon icon="material-symbols:delete-outline" />
                  </IconButton>
                </Stack>
              ))}
          </Stack>
        )}
      </AsyncSection>
      <LanguageFormDialog
        open={dialogOpen}
        language={editing}
        catalog={catalog.state.status === 'ready' ? catalog.state.data : []}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          languages.reload();
          setEditing(null);
        }}
      />
    </Stack>
  );
};

export default LanguagesSection;
