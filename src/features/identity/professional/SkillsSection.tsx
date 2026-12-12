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
  type SkillCatalogEntry,
  type SkillLevel,
  type UserSkill,
  type UserSkillAddRequest,
  type UserSkillUpdateRequest,
  addMySkill,
  deleteMySkill,
  identityConfigured,
  listMySkills,
  listSkillCatalog,
  updateMySkill,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const SKILL_LEVELS: readonly SkillLevel[] = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];

const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  BEGINNER: 'Débutant',
  INTERMEDIATE: 'Intermédiaire',
  ADVANCED: 'Avancé',
  EXPERT: 'Expert',
};

interface SkillFormDialogProps {
  open: boolean;
  /** Compétence en édition ; absent = ajout. */
  skill?: UserSkill | null;
  catalog: SkillCatalogEntry[];
  onClose: () => void;
  onSaved: () => void;
}

const SkillFormDialog = ({ open, skill, catalog, onClose, onSaved }: SkillFormDialogProps) => {
  const isEdit = Boolean(skill);
  const [skillId, setSkillId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [level, setLevel] = useState<SkillLevel>('INTERMEDIATE');
  const [years, setYears] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSkillId(skill?.skillId ?? '');
    setCustomName(skill?.customSkill ? (skill.skillName ?? '') : '');
    setCustomCategory(skill?.category ?? '');
    setLevel(skill?.level ?? 'INTERMEDIATE');
    setYears(skill?.yearsOfExperience != null ? String(skill.yearsOfExperience) : '');
    setError(null);
    setSubmitting(false);
  }, [open, skill]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: UserSkillAddRequest = {
      level,
      yearsOfExperience: years ? Number(years) : undefined,
    };
    if (skillId) {
      body.skillId = skillId;
    } else {
      body.customSkillName = customName;
      body.customSkillCategory = customCategory || undefined;
    }
    try {
      if (isEdit && skill) {
        const update: UserSkillUpdateRequest = { level, yearsOfExperience: body.yearsOfExperience };
        await updateMySkill(skill.id, update);
      } else {
        await addMySkill(body);
      }
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isForbidden
          ? 'Vous n’avez pas les droits pour modifier votre profil.'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{isEdit ? 'Modifier la compétence' : 'Ajouter une compétence'}</DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          {isEdit ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {skill?.skillName ?? skill?.skillCode ?? 'Compétence'}
            </Typography>
          ) : (
            <>
              <TextField
                select
                label="Compétence du catalogue"
                value={skillId}
                onChange={(event) => setSkillId(event.target.value)}
                fullWidth
                size="small"
              >
                <MenuItem value="">— Personnalisée —</MenuItem>
                {catalog.map((entry) => (
                  <MenuItem key={entry.id} value={entry.id}>
                    {entry.name ?? entry.code ?? entry.id}
                    {entry.category ? ` (${entry.category})` : ''}
                  </MenuItem>
                ))}
              </TextField>
              {!skillId ? (
                <>
                  <TextField
                    label="Nom de la compétence"
                    value={customName}
                    onChange={(event) => setCustomName(event.target.value)}
                    fullWidth
                    size="small"
                    required
                  />
                  <TextField
                    label="Catégorie (optionnel)"
                    value={customCategory}
                    onChange={(event) => setCustomCategory(event.target.value)}
                    fullWidth
                    size="small"
                  />
                </>
              ) : null}
            </>
          )}
          <TextField
            select
            label="Niveau"
            value={level}
            onChange={(event) => setLevel(event.target.value as SkillLevel)}
            fullWidth
            size="small"
            required
          >
            {SKILL_LEVELS.map((value) => (
              <MenuItem key={value} value={value}>
                {SKILL_LEVEL_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Années d’expérience"
            type="number"
            value={years}
            onChange={(event) => setYears(event.target.value)}
            fullWidth
            size="small"
            inputProps={{ min: 0, max: 60 }}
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

// Section « Compétences » : catalogue + compétences personnelles (CRUD).
const SkillsSection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<UserSkill | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const skills = useApiResource<UserSkill[]>(
    () => (identityConfigured ? listMySkills(true) : Promise.reject(new Error('unconfigured'))),
    [],
  );
  const catalog = useApiResource<SkillCatalogEntry[]>(
    () => (identityConfigured ? listSkillCatalog() : Promise.resolve([])),
    [],
  );

  const handleDelete = async (skill: UserSkill) => {
    try {
      await deleteMySkill(skill.id);
      skills.reload();
    } catch {
      setFeedback('La compétence n’a pas pu être supprimée.');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {skills.state.status === 'ready'
            ? `${skills.state.data.filter((s) => !s.archived).length} compétence(s)`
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
        state={skills.state}
        emptyText="Aucune compétence déclarée."
        forbiddenText="Vous n’avez pas accès à vos compétences."
        errorText="Les compétences n’ont pas pu être chargées."
        onRetry={skills.reload}
        isEmpty={(data) => data.filter((s) => !s.archived).length === 0}
      >
        {(data) => (
          <Stack spacing={1}>
            {data
              .filter((skill) => !skill.archived)
              .map((skill) => (
                <Stack
                  key={skill.id}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{
                    p: 1.5,
                    border: 1,
                    borderColor: 'divider',
                    borderRadius: 1,
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {skill.skillName ?? skill.skillCode ?? 'Compétence'}
                      {skill.category ? ` — ${skill.category}` : ''}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {skill.yearsOfExperience != null ? `${skill.yearsOfExperience} an(s) · ` : ''}
                      {skill.customSkill ? 'personnalisée' : 'catalogue'}
                    </Typography>
                  </Box>
                  <Chip size="small" label={SKILL_LEVEL_LABELS[skill.level]} variant="outlined" />
                  <IconButton
                    size="small"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditing(skill);
                      setDialogOpen(true);
                    }}
                  >
                    <IconifyIcon icon="material-symbols:edit-outline" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(skill)}
                  >
                    <IconifyIcon icon="material-symbols:delete-outline" />
                  </IconButton>
                </Stack>
              ))}
          </Stack>
        )}
      </AsyncSection>
      <SkillFormDialog
        open={dialogOpen}
        skill={editing}
        catalog={catalog.state.status === 'ready' ? catalog.state.data : []}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          skills.reload();
          setEditing(null);
        }}
      />
    </Stack>
  );
};

export default SkillsSection;
