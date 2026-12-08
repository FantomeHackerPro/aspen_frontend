import { Button, Paper, Stack, Typography } from '@mui/material';
import IconifyIcon from 'components/base/IconifyIcon';

export type FeedbackStateKind = 'error' | 'forbidden' | 'empty' | 'success' | 'info';

const KIND_STYLES: Record<FeedbackStateKind, { icon: string; color: string; label: string }> = {
  error: { icon: 'material-symbols:error-outline', color: 'error.main', label: 'Erreur' },
  forbidden: {
    icon: 'material-symbols:lock-outline',
    color: 'warning.main',
    label: 'Accès refusé',
  },
  empty: {
    icon: 'material-symbols:inbox-outline',
    color: 'text.secondary',
    label: 'Aucun élément',
  },
  success: {
    icon: 'material-symbols:check-circle-outline',
    color: 'success.main',
    label: 'Succès',
  },
  info: { icon: 'material-symbols:info-outline', color: 'info.main', label: 'Information' },
};

interface FeedbackStateProps {
  kind?: FeedbackStateKind;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

// État réutilisable loading-free : erreur, interdit, vide, succès, info (AUR-022, NFR-005).
// Les messages restent génériques — jamais de détail technique (SEC-40).
const FeedbackState = ({
  kind = 'info',
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
}: FeedbackStateProps) => {
  const style = KIND_STYLES[kind];

  return (
    <Paper sx={{ p: { xs: 3, lg: 5 }, maxWidth: '42rem', mx: 'auto', width: 1 }}>
      <Stack spacing={2} alignItems="flex-start">
        <Stack direction="row" spacing={1.5} alignItems="center">
          <IconifyIcon icon={style.icon} sx={{ fontSize: 32, color: style.color }} />
          <Typography variant="h5">{title}</Typography>
        </Stack>
        {description ? (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {description}
          </Typography>
        ) : null}
        {actionLabel ? (
          <Button
            variant="contained"
            size="small"
            href={actionHref}
            onClick={onAction}
            disabled={!actionHref && !onAction}
          >
            {actionLabel}
          </Button>
        ) : null}
      </Stack>
    </Paper>
  );
};

export default FeedbackState;
