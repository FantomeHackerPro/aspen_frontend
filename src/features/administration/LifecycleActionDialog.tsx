import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  TextField,
} from '@mui/material';
import { ApiError } from 'services/http';
import {
  type UserIdentity,
  disableIdentity,
  reactivateIdentity,
  softDeleteIdentity,
  suspendIdentity,
} from 'services/identity/client';

export type LifecycleAction = 'suspend' | 'reactivate' | 'disable' | 'softDelete';

interface LifecycleActionDialogProps {
  target: { identity: UserIdentity; action: LifecycleAction } | null;
  onClose: () => void;
  onDone: (message: string) => void;
}

const ACTION_COPY: Record<
  LifecycleAction,
  { title: string; description: string; confirm: string }
> = {
  suspend: {
    title: 'Suspendre le compte',
    description: 'Le compte sera suspendu : l’utilisateur ne pourra plus se connecter.',
    confirm: 'Suspendre',
  },
  reactivate: {
    title: 'Réactiver le compte',
    description: 'Le compte retrouvera un accès normal selon son statut.',
    confirm: 'Réactiver',
  },
  disable: {
    title: 'Désactiver le compte',
    description: 'Le compte sera désactivé de façon plus durable qu’une suspension.',
    confirm: 'Désactiver',
  },
  softDelete: {
    title: 'Supprimer le compte',
    description:
      'Suppression logique du compte. Cette action est tracée et peut être réversible côté backend.',
    confirm: 'Supprimer',
  },
};

const ACTION_CALLS: Record<
  LifecycleAction,
  (id: string, body: { reason?: string }) => Promise<unknown>
> = {
  suspend: suspendIdentity,
  reactivate: reactivateIdentity,
  disable: disableIdentity,
  softDelete: softDeleteIdentity,
};

// Dialogue de confirmation des actions de cycle de vie d'un compte
// (POST /admin/identities/{id}/...). Le motif est transmis au backend
// (AccountLifecycleActionRequest.reason) pour l'audit — jamais de secret (SEC-40).
const LifecycleActionDialog = ({ target, onClose, onDone }: LifecycleActionDialogProps) => {
  const action = target?.action ?? null;
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setReason('');
      setError(null);
      setSubmitting(false);
    }
  }, [target]);

  const handleSubmit = async () => {
    if (!target || !action) return;
    setSubmitting(true);
    setError(null);
    try {
      await ACTION_CALLS[action](target.identity.id, { reason: reason || undefined });
      onDone(`Action « ${ACTION_COPY[action].confirm} » appliquée à ${target.identity.email}.`);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError && err.isForbidden) {
        setError('Vous n’avez pas les droits pour cette action.');
      } else if (err instanceof ApiError && err.isConflict) {
        setError('Le compte a changé d’état entre-temps. Rechargez la liste.');
      } else {
        setError('L’action n’a pas pu être appliquée. Réessayez.');
      }
    }
  };

  const copy = action ? ACTION_COPY[action] : null;

  return (
    <Dialog
      open={Boolean(target)}
      onClose={submitting ? undefined : onClose}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle>{copy?.title ?? ''}</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          {copy?.description} Compte : <strong>{target?.identity.email}</strong>
        </DialogContentText>
        <TextField
          label="Motif (optionnel)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          fullWidth
          size="small"
          multiline
          minRows={2}
          disabled={submitting}
        />
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          Annuler
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color={action === 'softDelete' || action === 'disable' ? 'error' : 'primary'}
          disabled={submitting}
        >
          {submitting ? 'En cours…' : copy?.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default LifecycleActionDialog;
