import { Box, Paper, Stack, Typography } from '@mui/material';

const Welcome = () => {
  return (
    <Box
      sx={{
        display: 'grid',
        alignContent: 'center',
        height: 1,
        py: 10,
      }}
    >
      <Paper sx={{ p: { xs: 3, lg: 5 }, maxWidth: '42rem', mx: 'auto', width: 1 }}>
        <Stack spacing={2} alignItems="center" sx={{ textAlign: 'center' }}>
          <Typography variant="h3" sx={{ fontWeight: 'light', color: 'primary.main' }}>
            Bienvenue sur ASPEN
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Le socle de l&apos;application est en place. Les modules métier seront livrés
            progressivement.
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
};

export default Welcome;
