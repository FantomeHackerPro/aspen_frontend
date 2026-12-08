import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import IconifyIcon from 'components/base/IconifyIcon';

interface ModulePlaceholderProps {
  title: string;
  description: string;
  icon: string;
}

// État « module en cours de livraison » pour les domaines métier en attente
// des contrats OpenAPI backend (Q-04) — jamais de données fictives (AUR-019/022).
const ModulePlaceholder = ({ title, description, icon }: ModulePlaceholderProps) => {
  return (
    <Box sx={{ display: 'grid', alignContent: 'center', height: 1, py: 10 }}>
      <Paper sx={{ p: { xs: 3, lg: 5 }, maxWidth: '42rem', mx: 'auto', width: 1 }}>
        <Stack spacing={2} alignItems="flex-start">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconifyIcon icon={icon} sx={{ fontSize: 32, color: 'primary.main' }} />
            <Typography variant="h5">{title}</Typography>
          </Stack>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {description}
          </Typography>
          <Chip size="small" color="info" variant="outlined" label="Module en cours de livraison" />
        </Stack>
      </Paper>
    </Box>
  );
};

export default ModulePlaceholder;
