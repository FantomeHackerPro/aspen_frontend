import { Box, Button, Stack, Typography } from '@mui/material';
import paths from 'routes/paths';

// Page 403 sobre — utilisée pour les accès refusés explicites (AUR-022, NFR-005).
const PageForbidden = () => {
  return (
    <Stack
      sx={{
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        p: { xs: 2.5, sm: 5 },
        textAlign: 'center',
      }}
    >
      <Box sx={{ maxWidth: '30rem' }}>
        <Typography
          variant="h2"
          sx={{
            color: 'text.disabled',
            fontWeight: 'medium',
            mb: 2,
            fontSize: { xs: 'h4.fontSize', sm: 'h2.fontSize' },
          }}
        >
          Accès refusé
        </Typography>
        <Typography
          variant="h5"
          sx={{
            color: 'text.secondary',
            fontWeight: 'normal',
            mb: 5,
            fontSize: { xs: 'subtitle1.fontSize', sm: 'h5.fontSize' },
          }}
        >
          Vous n&apos;avez pas les droits nécessaires pour accéder à cette page. Si vous pensez
          qu&apos;il s&apos;agit d&apos;une erreur, contactez votre administrateur.
        </Typography>
        <Button variant="contained" href={paths.app} sx={{ px: 7 }}>
          Retour à l&apos;accueil
        </Button>
      </Box>
    </Stack>
  );
};

export default PageForbidden;
