import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import paths from 'routes/paths';
import { ApiError } from 'services/http';
import { submitAccessRequest } from 'services/identity/client';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Clés alignées sur l'enum `AccountStatus` d'Identity Service (cf. RequireAuth
// qui propage `accountStatus` via ?reason=).
const BLOCKED_REASONS: Record<string, string> = {
  PENDING_VERIFICATION: 'votre compte est en attente de vérification',
  SUSPENDED: 'votre compte est suspendu',
  DISABLED: 'votre compte est désactivé',
  DELETED: 'votre compte a été supprimé',
  ANONYMIZED: 'votre compte a été anonymisé',
};

type SubmitState = 'idle' | 'loading' | 'success' | 'error';

const AccessRequest = () => {
  const [searchParams] = useSearchParams();
  const reason = searchParams.get('reason') ?? '';

  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [emailError, setEmailError] = useState('');
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [correlationId, setCorrelationId] = useState<string>();

  const blockedReason = BLOCKED_REASONS[reason];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!EMAIL_PATTERN.test(email)) {
      setEmailError('Adresse e-mail invalide.');
      return;
    }
    setEmailError('');
    setSubmitState('loading');

    try {
      await submitAccessRequest({ email, message: message || undefined });
      setSubmitState('success');
    } catch (error) {
      setCorrelationId(error instanceof ApiError ? error.correlationId : undefined);
      setSubmitState('error');
    }
  };

  return (
    <Stack
      direction="column"
      sx={{
        height: 1,
        alignItems: 'center',
        justifyContent: 'center',
        py: 10,
      }}
    >
      <Grid
        container
        component="form"
        onSubmit={handleSubmit}
        noValidate
        sx={{
          maxWidth: '35rem',
          rowGap: 3,
          p: { xs: 3, sm: 5 },
        }}
      >
        <Grid size={12}>
          <Stack spacing={1}>
            <Typography variant="h4">Demande d&apos;accès</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              L&apos;accès à ASPEN se fait sur invitation. Remplissez ce formulaire pour demander un
              accès — un administrateur examinera votre demande.
            </Typography>
          </Stack>
        </Grid>

        {blockedReason ? (
          <Grid size={12}>
            <Alert severity="warning">
              {`Pour information : ${blockedReason}. Vous pouvez soumettre une nouvelle demande ci-dessous.`}
            </Alert>
          </Grid>
        ) : null}

        {submitState === 'success' ? (
          <Grid size={12}>
            <Alert severity="success">
              Votre demande a été envoyée. Vous serez notifié dès qu&apos;un administrateur
              l&apos;aura traitée.
            </Alert>
          </Grid>
        ) : null}

        {submitState === 'error' ? (
          <Grid size={12}>
            <Alert severity="error">
              {"Impossible d'envoyer la demande pour le moment."}
              {correlationId ? ` (Référence : ${correlationId})` : ''}
            </Alert>
          </Grid>
        ) : null}

        {submitState !== 'success' ? (
          <>
            <Grid size={12}>
              <TextField
                label="Adresse e-mail"
                type="email"
                required
                fullWidth
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={Boolean(emailError)}
                helperText={emailError}
                disabled={submitState === 'loading'}
              />
            </Grid>
            <Grid size={12}>
              <TextField
                label="Message (optionnel)"
                multiline
                minRows={3}
                fullWidth
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={submitState === 'loading'}
              />
            </Grid>
            <Grid size={12}>
              <Button type="submit" variant="contained" disabled={submitState === 'loading'}>
                {submitState === 'loading' ? 'Envoi…' : "Demander l'accès"}
              </Button>
            </Grid>
          </>
        ) : null}

        <Grid size={12}>
          <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
            <Link href={paths.login}>Retour à la connexion</Link>
          </Typography>
        </Grid>
      </Grid>
    </Stack>
  );
};

export default AccessRequest;
