import { Link, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import paths from 'routes/paths';

const AccessRequest = () => {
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
              L&apos;accès à ASPEN se fait sur invitation. Si vous pensez qu&apos;il s&apos;agit
              d&apos;une erreur, contactez votre administrateur ou le support interne pour soumettre
              une demande d&apos;accès.
            </Typography>
          </Stack>
        </Grid>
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
