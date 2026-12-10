import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Box, Button, Link, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { AuthError } from 'auth/types';
import { consumeAuthReturnTo, consumeSessionExpired } from 'lib/auth-return-to';
import { useAuth } from 'providers/AuthProvider';
import paths from 'routes/paths';

// Messages d'erreur génériques : jamais de détail technique, et aucune distinction
// entre « email inconnu » et « mot de passe incorrect » (AGENTS 14, SEC-40, PRD §10).
const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Identifiants incorrects.',
  ACCOUNT_NOT_READY:
    'Votre compte ne permet pas la connexion pour le moment. Contactez un administrateur.',
  NETWORK: 'Serveur injoignable. Vérifiez votre connexion.',
  UNKNOWN: 'Erreur de connexion. Réessayez.',
};

const LoginForm = () => {
  const navigate = useNavigate();
  const { status, login, loginWithIdp, loginWithPassword } = useAuth();
  // Drapeau « session expirée » posé par le handler 401 du client HTTP (usage unique).
  const [sessionExpired] = useState(() => consumeSessionExpired());
  // Bouton Google affiché uniquement si l'IdP « google » est activé côté build (AUR-013).
  const googleEnabled = import.meta.env.VITE_OIDC_GOOGLE_ENABLED === 'true';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') {
      navigate(consumeAuthReturnTo() ?? paths.app, { replace: true });
    }
  }, [status, navigate]);

  const unconfigured = status === 'unconfigured';
  // Boutons désactivés pendant la requête (ou l'init SSO) pour éviter les doubles envois.
  const busy = status === 'loading' || submitting;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginWithPassword(email.trim(), password);
    } catch (err) {
      const code = err instanceof AuthError ? err.code : 'UNKNOWN';
      setError(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UNKNOWN);
    } finally {
      // Le mot de passe n'est jamais conservé (AGENTS 3, SEC-40).
      setPassword('');
      setSubmitting(false);
    }
  };

  return (
    <Stack
      direction="column"
      sx={{
        height: 1,
        alignItems: 'center',
        justifyContent: 'space-between',
        pt: { md: 10 },
        pb: 10,
      }}
    >
      <div />

      <Grid
        container
        sx={{
          maxWidth: '35rem',
          rowGap: 4,
          p: { xs: 3, sm: 5 },
          mb: 5,
        }}
      >
        <Grid size={12}>
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography variant="h4">Connexion</Typography>
            <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
              Accédez à la plateforme via votre compte ASPEN.
            </Typography>
          </Stack>
        </Grid>

        {sessionExpired && (
          <Grid size={12}>
            <Alert severity="info">Votre session a expiré. Reconnectez-vous pour continuer.</Alert>
          </Grid>
        )}

        {unconfigured && (
          <Grid size={12}>
            <Alert severity="warning">
              La connexion OIDC n&apos;est pas configurée (variables VITE_OIDC_* manquantes).
            </Alert>
          </Grid>
        )}

        <Grid size={12}>
          <Box
            component="form"
            onSubmit={onSubmit}
            noValidate
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
              fullWidth
              disabled={busy || unconfigured}
            />
            <TextField
              label="Mot de passe"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              fullWidth
              disabled={busy || unconfigured}
            />
            {error && <Alert severity="error">{error}</Alert>}
            <Button
              type="submit"
              fullWidth
              size="large"
              variant="contained"
              disabled={busy || unconfigured}
            >
              {submitting ? 'Connexion…' : 'Se connecter'}
            </Button>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, my: 1 }}>
              <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
              <Typography variant="subtitle2" sx={{ color: 'text.secondary' }}>
                ou
              </Typography>
              <Box sx={{ flex: 1, height: '1px', bgcolor: 'divider' }} />
            </Box>

            <Button
              fullWidth
              size="large"
              variant="outlined"
              onClick={login}
              disabled={busy || unconfigured}
            >
              {status === 'loading' ? 'Vérification de la session…' : 'Se connecter avec Keycloak'}
            </Button>
            {googleEnabled && (
              <Button
                fullWidth
                size="large"
                variant="outlined"
                onClick={() => loginWithIdp('google')}
                disabled={busy || unconfigured}
              >
                Continuer avec Google
              </Button>
            )}

            <Typography variant="subtitle2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
              Vous n&apos;avez pas de compte ?{' '}
              <Link href={paths.accessRequest} sx={{ ml: 0.5 }}>
                Demander l&apos;accès
              </Link>
            </Typography>
          </Box>
        </Grid>
      </Grid>
      <div />
    </Stack>
  );
};

export default LoginForm;
