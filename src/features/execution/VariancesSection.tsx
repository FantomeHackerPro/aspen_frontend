import {
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import { type ExecutionVariance, listExecutionVariances } from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

interface VariancesSectionProps {
  projectId: string;
}

const STATUS_LABELS: Record<string, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  BLOCKED: 'Bloqué',
  DONE: 'Terminé',
};

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

const varianceColor = (days?: number | null) =>
  days == null
    ? 'text.primary'
    : days > 0
      ? 'error.main'
      : days < 0
        ? 'success.main'
        : 'text.primary';

// Section écarts planifié/réel en jours (lecture seule).
const VariancesSection = ({ projectId }: VariancesSectionProps) => {
  const { state, reload } = useApiResource<ExecutionVariance[]>(
    () => listExecutionVariances(projectId),
    [projectId],
  );

  return (
    <Stack spacing={1}>
      <Typography variant="h6">Écarts planifié / réalisé</Typography>
      <AsyncSection
        state={state}
        emptyText="Aucun écart à afficher."
        forbiddenText="Vous n’avez pas les droits pour consulter les écarts."
        errorText="Les écarts n’ont pas pu être chargés."
        onRetry={reload}
        isEmpty={(variances) => variances.length === 0}
      >
        {(variances) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Élément</TableCell>
                  <TableCell>Statut</TableCell>
                  <TableCell>Début prévu</TableCell>
                  <TableCell>Début réel</TableCell>
                  <TableCell align="right">Écart début (j)</TableCell>
                  <TableCell align="right">Écart fin (j)</TableCell>
                  <TableCell align="right">Écart durée (j)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {variances.map((variance) => (
                  <TableRow key={variance.workItemId}>
                    <TableCell>{variance.workItemName}</TableCell>
                    <TableCell>
                      {variance.status ? (
                        <Chip
                          label={STATUS_LABELS[variance.status] ?? variance.status}
                          size="small"
                        />
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>{formatDate(variance.plannedStart)}</TableCell>
                    <TableCell>{formatDate(variance.actualStart)}</TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: varianceColor(variance.startVarianceDays) }}
                    >
                      {variance.startVarianceDays ?? '—'}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: varianceColor(variance.endVarianceDays) }}
                    >
                      {variance.endVarianceDays ?? '—'}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: varianceColor(variance.durationVarianceDays) }}
                    >
                      {variance.durationVarianceDays ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </AsyncSection>
    </Stack>
  );
};

export default VariancesSection;
