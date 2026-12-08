import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { consumeAuthReturnTo } from 'lib/auth-return-to';
import { useAuth } from 'providers/AuthProvider';
import paths from 'routes/paths';
import PageLoader from 'components/loading/PageLoader';

// keycloak-js traite le ?code&state au moment de init() ; cette page affiche les
// erreurs OIDC renvoyées par Keycloak (?error=...) et redirige vers la page
// d'origine mémorisée par RequireAuth, sinon vers /app (KCF-007).
const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { status, login } = useAuth();
  const oidcError = searchParams.get('error');

  useEffect(() => {
    if (oidcError) return;
    if (status === 'authenticated') {
      navigate(consumeAuthReturnTo() ?? paths.app, { replace: true });
    } else if (status === 'unauthenticated' || status === 'unconfigured') {
      navigate(paths.login, { replace: true });
    }
  }, [status, navigate, oidcError]);

  if (oidcError) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 3,
        }}
      >
        <Stack spacing={3} sx={{ maxWidth: '28rem', width: 1 }}>
          <Stack spacing={1}>
            <Typography variant="h5">La connexion a échoué</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Le fournisseur d&apos;identité a refusé la connexion ou la session a expiré. Réessayez
              ; si le problème persiste, contactez votre administrateur.
            </Typography>
          </Stack>
          <Alert severity="error">Code erreur : {oidcError}</Alert>
          <Stack direction="row" spacing={2}>
            <Button variant="contained" onClick={login}>
              Réessayer
            </Button>
            <Button variant="outlined" onClick={() => navigate(paths.login, { replace: true })}>
              Retour à la connexion
            </Button>
          </Stack>
        </Stack>
      </Box>
    );
  }

  return <PageLoader />;
};

export default AuthCallback;
