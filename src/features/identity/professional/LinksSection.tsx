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
  type ProfessionalLink,
  type ProfessionalLinkCreateRequest,
  type ProfessionalLinkType,
  addMyLink,
  deleteMyLink,
  identityConfigured,
  listMyLinks,
  updateMyLink,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const LINK_TYPES: readonly ProfessionalLinkType[] = [
  'WEBSITE',
  'LINKEDIN',
  'GITHUB',
  'PORTFOLIO',
  'OTHER',
];

const LINK_TYPE_LABELS: Record<ProfessionalLinkType, string> = {
  WEBSITE: 'Site web',
  LINKEDIN: 'LinkedIn',
  GITHUB: 'GitHub',
  PORTFOLIO: 'Portfolio',
  OTHER: 'Autre',
};

interface LinkFormDialogProps {
  open: boolean;
  link?: ProfessionalLink | null;
  onClose: () => void;
  onSaved: () => void;
}

const LinkFormDialog = ({ open, link, onClose, onSaved }: LinkFormDialogProps) => {
  const isEdit = Boolean(link);
  const [linkType, setLinkType] = useState<ProfessionalLinkType>('WEBSITE');
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLinkType(link?.linkType ?? 'WEBSITE');
    setUrl(link?.url ?? '');
    setLabel(link?.label ?? '');
    setError(null);
    setSubmitting(false);
  }, [open, link]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: ProfessionalLinkCreateRequest = {
      linkType,
      url,
      label: label || undefined,
    };
    try {
      if (isEdit && link) {
        await updateMyLink(link.id, body);
      } else {
        await addMyLink(body);
      }
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isValidationError
          ? 'Vérifiez le type et l’URL saisis.'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{isEdit ? 'Modifier le lien' : 'Ajouter un lien'}</DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Type"
            value={linkType}
            onChange={(event) => setLinkType(event.target.value as ProfessionalLinkType)}
            fullWidth
            size="small"
            required
          >
            {LINK_TYPES.map((value) => (
              <MenuItem key={value} value={value}>
                {LINK_TYPE_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="URL"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            fullWidth
            size="small"
            required
            type="url"
          />
          <TextField
            label="Libellé (optionnel)"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            fullWidth
            size="small"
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

// Section « Liens professionnels » : site web, LinkedIn, GitHub… (CRUD).
const LinksSection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ProfessionalLink | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const links = useApiResource<ProfessionalLink[]>(
    () => (identityConfigured ? listMyLinks(true) : Promise.reject(new Error('unconfigured'))),
    [],
  );

  const handleDelete = async (link: ProfessionalLink) => {
    try {
      await deleteMyLink(link.id);
      links.reload();
    } catch {
      setFeedback('Le lien n’a pas pu être supprimé.');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {links.state.status === 'ready'
            ? `${links.state.data.filter((l) => !l.archived).length} lien(s)`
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
        state={links.state}
        emptyText="Aucun lien professionnel."
        forbiddenText="Vous n’avez pas accès à vos liens."
        errorText="Les liens n’ont pas pu être chargés."
        onRetry={links.reload}
        isEmpty={(data) => data.filter((l) => !l.archived).length === 0}
      >
        {(data) => (
          <Stack spacing={1}>
            {data
              .filter((link) => !link.archived)
              .map((link) => (
                <Stack
                  key={link.id}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                >
                  <Chip size="small" label={LINK_TYPE_LABELS[link.linkType]} variant="outlined" />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} noWrap>
                      {link.label || link.url}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                      {link.url}
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditing(link);
                      setDialogOpen(true);
                    }}
                  >
                    <IconifyIcon icon="material-symbols:edit-outline" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(link)}
                  >
                    <IconifyIcon icon="material-symbols:delete-outline" />
                  </IconButton>
                </Stack>
              ))}
          </Stack>
        )}
      </AsyncSection>
      <LinkFormDialog
        open={dialogOpen}
        link={editing}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          links.reload();
          setEditing(null);
        }}
      />
    </Stack>
  );
};

export default LinksSection;
