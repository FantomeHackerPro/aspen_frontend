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
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import { ApiError } from 'services/http';
import {
  type Certification,
  type CertificationCreateRequest,
  type CertificationVerificationStatus,
  addMyCertification,
  deleteMyCertification,
  identityConfigured,
  listMyCertifications,
  updateMyCertification,
} from 'services/identity/client';
import IconifyIcon from 'components/base/IconifyIcon';
import { AsyncSection } from 'components/common/AsyncSection';

const VERIFICATION_LABELS: Record<CertificationVerificationStatus, string> = {
  DECLARED: 'Déclarée',
  PENDING_VERIFICATION: 'En vérification',
  VERIFIED: 'Vérifiée',
  REJECTED: 'Rejetée',
  EXPIRED: 'Expirée',
};

const VERIFICATION_COLORS: Record<
  CertificationVerificationStatus,
  'default' | 'info' | 'success' | 'error' | 'warning'
> = {
  DECLARED: 'default',
  PENDING_VERIFICATION: 'info',
  VERIFIED: 'success',
  REJECTED: 'error',
  EXPIRED: 'warning',
};

const toDateInput = (value?: string | null) => (value ? value.slice(0, 10) : '');

interface CertificationFormDialogProps {
  open: boolean;
  certification?: Certification | null;
  onClose: () => void;
  onSaved: () => void;
}

const CertificationFormDialog = ({
  open,
  certification,
  onClose,
  onSaved,
}: CertificationFormDialogProps) => {
  const isEdit = Boolean(certification);
  const [name, setName] = useState('');
  const [issuingOrganization, setIssuingOrganization] = useState('');
  const [credentialReference, setCredentialReference] = useState('');
  const [obtainedAt, setObtainedAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(certification?.name ?? '');
    setIssuingOrganization(certification?.issuingOrganization ?? '');
    setCredentialReference(certification?.credentialReference ?? '');
    setObtainedAt(toDateInput(certification?.obtainedAt));
    setExpiresAt(toDateInput(certification?.expiresAt));
    setError(null);
    setSubmitting(false);
  }, [open, certification]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    const body: CertificationCreateRequest = {
      name,
      issuingOrganization,
      credentialReference: credentialReference || undefined,
      obtainedAt,
      expiresAt: expiresAt || undefined,
    };
    try {
      if (isEdit && certification) {
        await updateMyCertification(certification.id, body);
      } else {
        await addMyCertification(body);
      }
      onSaved();
      onClose();
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof ApiError && err.isValidationError
          ? 'Vérifiez les champs obligatoires (nom, organisme, date d’obtention).'
          : 'L’enregistrement a échoué. Réessayez.',
      );
    }
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        {isEdit ? 'Modifier la certification' : 'Ajouter une certification'}
      </DialogTitle>
      <DialogContent>
        <Stack component="form" onSubmit={handleSubmit} spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Nom de la certification"
            value={name}
            onChange={(event) => setName(event.target.value)}
            fullWidth
            size="small"
            required
          />
          <TextField
            label="Organisme certificateur"
            value={issuingOrganization}
            onChange={(event) => setIssuingOrganization(event.target.value)}
            fullWidth
            size="small"
            required
          />
          <TextField
            label="Référence du justificatif (optionnel)"
            value={credentialReference}
            onChange={(event) => setCredentialReference(event.target.value)}
            fullWidth
            size="small"
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              label="Obtenue le"
              type="date"
              value={obtainedAt}
              onChange={(event) => setObtainedAt(event.target.value)}
              fullWidth
              size="small"
              required
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="Expire le"
              type="date"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
              fullWidth
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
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

// Section « Certifications » (CRUD ; le statut de vérification est géré
// côté backend/admin — l'utilisateur ne peut pas se déclarer vérifié).
const CertificationsSection = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Certification | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const certifications = useApiResource<Certification[]>(
    () =>
      identityConfigured ? listMyCertifications(true) : Promise.reject(new Error('unconfigured')),
    [],
  );

  const handleDelete = async (certification: Certification) => {
    try {
      await deleteMyCertification(certification.id);
      certifications.reload();
    } catch {
      setFeedback('La certification n’a pas pu être supprimée.');
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {certifications.state.status === 'ready'
            ? `${certifications.state.data.filter((c) => !c.archived).length} certification(s)`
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
        state={certifications.state}
        emptyText="Aucune certification déclarée."
        forbiddenText="Vous n’avez pas accès à vos certifications."
        errorText="Les certifications n’ont pas pu être chargées."
        onRetry={certifications.reload}
        isEmpty={(data) => data.filter((c) => !c.archived).length === 0}
      >
        {(data) => (
          <Stack spacing={1}>
            {data
              .filter((certification) => !certification.archived)
              .map((certification) => (
                <Stack
                  key={certification.id}
                  direction="row"
                  spacing={1}
                  alignItems="flex-start"
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {certification.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {[certification.issuingOrganization, certification.obtainedAt?.slice(0, 10)]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Box>
                  {certification.verificationStatus ? (
                    <Chip
                      size="small"
                      label={VERIFICATION_LABELS[certification.verificationStatus]}
                      color={VERIFICATION_COLORS[certification.verificationStatus]}
                      variant="outlined"
                    />
                  ) : null}
                  <IconButton
                    size="small"
                    aria-label="Modifier"
                    onClick={() => {
                      setEditing(certification);
                      setDialogOpen(true);
                    }}
                  >
                    <IconifyIcon icon="material-symbols:edit-outline" />
                  </IconButton>
                  <IconButton
                    size="small"
                    aria-label="Supprimer"
                    onClick={() => handleDelete(certification)}
                  >
                    <IconifyIcon icon="material-symbols:delete-outline" />
                  </IconButton>
                </Stack>
              ))}
          </Stack>
        )}
      </AsyncSection>
      <CertificationFormDialog
        open={dialogOpen}
        certification={editing}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          certifications.reload();
          setEditing(null);
        }}
      />
    </Stack>
  );
};

export default CertificationsSection;
