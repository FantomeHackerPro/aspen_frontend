import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Box, Button, Link, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { consumeAuthReturnTo, consumeSessionExpired } from 'lib/auth-return-to';
import { useAuth } from 'providers/AuthProvider';
import paths from 'routes/paths';

// Connexion exclusivement via Keycloak (Authorization Code + PKCE S256) : le
// frontend ne collecte jamais de mot de passe (AUR-011, SEC-16/18, AGENTS 3).
const LoginForm = () => {
  const navigate = useNavigate();
  const { status, login, loginWithIdp } = useAuth();
  // Drapeau « session expirée » posé par le handler 401 du client HTTP (usage unique).
  const [sessionExpired] = useState(() => consumeSessionExpired());
  // Bouton Google affiché uniquement si l'IdP « google » est activé côté build (AUR-013).
  const googleEnabled = import.meta.env.VITE_OIDC_GOOGLE_ENABLED === 'true';

  useEffect(() => {
    if (status === 'authenticated') {
      navigate(consumeAuthReturnTo() ?? paths.app, { replace: true });
    }
  }, [status, navigate]);

  const unconfigured = status === 'unconfigured';
  // Boutons désactivés pendant l'init SSO pour éviter les doubles redirections.
  const busy = status === 'loading';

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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Button
              fullWidth
              size="large"
              variant="contained"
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
