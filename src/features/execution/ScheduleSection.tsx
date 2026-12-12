import {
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
import { type ScheduleView, getScheduleView } from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

interface ScheduleSectionProps {
  projectId: string;
}

const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

// Section planning réel : vue planifié vs réalisé (lecture seule).
const ScheduleSection = ({ projectId }: ScheduleSectionProps) => {
  const { state, reload } = useApiResource<ScheduleView>(
    () => getScheduleView(projectId),
    [projectId],
  );

  return (
    <Stack spacing={1}>
      <Typography variant="h6">Planning réel</Typography>
      <AsyncSection
        state={state}
        emptyText="Aucune ligne de planning."
        forbiddenText="Vous n’avez pas les droits pour consulter le planning réel."
        errorText="Le planning réel n’a pas pu être chargé."
        onRetry={reload}
        isEmpty={(view) => view.rows.length === 0}
      >
        {(view) => (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Élément</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Statut</TableCell>
                  <TableCell>Début prévu</TableCell>
                  <TableCell>Fin prévue</TableCell>
                  <TableCell>Début réel</TableCell>
                  <TableCell>Fin réelle</TableCell>
                  <TableCell align="right">Écart fin (j)</TableCell>
                  <TableCell align="right">%</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {view.rows.map((row) => (
                  <TableRow key={row.workItemId}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>{row.type}</TableCell>
                    <TableCell>{row.status}</TableCell>
                    <TableCell>{formatDate(row.plannedStart)}</TableCell>
                    <TableCell>{formatDate(row.plannedEnd)}</TableCell>
                    <TableCell>{formatDate(row.actualStart)}</TableCell>
                    <TableCell>{formatDate(row.actualEnd)}</TableCell>
                    <TableCell align="right">
                      {row.endVarianceDays != null ? row.endVarianceDays : '—'}
                    </TableCell>
                    <TableCell align="right">
                      {row.progress != null ? `${Math.round(row.progress)} %` : '—'}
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

export default ScheduleSection;
