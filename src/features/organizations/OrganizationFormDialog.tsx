import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { ApiError } from 'services/http';
import {
  type Organization,
  type OrganizationStatus,
  createOrganization,
  updateOrganization,
} from 'services/project-management/client';

const ORGANIZATION_STATUSES: readonly OrganizationStatus[] = ['ACTIVE', 'ARCHIVED'];

interface OrganizationFormDialogProps {
  open: boolean;
  /** Organisation en édition ; absente = création. */
  organization?: Organization;
  onClose: () => void;
  onSaved: (organization: Organization) => void;
}

// Formulaire création/édition d'organisation (POST/PUT /api/v1/organizations).
const OrganizationFormDialog = ({
  open,
  organization,
  onClose,
  onSaved,
}: OrganizationFormDialogProps) => {
  const isEdit = Boolean(organization);
  const [name, setName] = useState(organization?.name ?? '');
  const [description, setDescription] = useState(organization?.description ?? '');
  const [status, setStatus] = useState<OrganizationStatus>(organization?.status ?? 'ACTIVE');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(organization?.name ?? '');
    setDescription(organization?.description ?? '');
    setStatus(organization?.status ?? 'ACTIVE');
    setError(null);
    setSubmitting(false);
  }, [open, organization]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Le nom de l’organisation est requis.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const saved = isEdit
        ? await updateOrganization(organization!.id, {
            name: name.trim(),
            description: description.trim() || undefined,
            status,
          })
        : await createOrganization({
            name: name.trim(),
            description: description.trim() || undefined,
          });
      onSaved(saved);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.isForbidden) {
        setError('Vous n’avez pas les droits pour cette action.');
      } else {
        setError('L’enregistrement a échoué. Réessayez.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle component="h6">
        {isEdit ? 'Modifier l’organisation' : 'Nouvelle organisation'}
      </DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {error ? <Alert severity="error">{error}</Alert> : null}
            <TextField
              required
              label="Nom"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoFocus
            />
            <TextField
              label="Description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              multiline
              minRows={2}
            />
            {isEdit ? (
              <TextField
                select
                label="Statut"
                value={status}
                onChange={(event) => setStatus(event.target.value as OrganizationStatus)}
              >
                {ORGANIZATION_STATUSES.map((value) => (
                  <MenuItem key={value} value={value}>
                    {value}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="soft" color="neutral" onClick={onClose} disabled={submitting}>
            Annuler
          </Button>
          <Button type="submit" variant="contained" disabled={submitting}>
            {submitting ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default OrganizationFormDialog;
