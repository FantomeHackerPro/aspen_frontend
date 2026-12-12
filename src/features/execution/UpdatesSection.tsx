import { useState } from 'react';
import {
  Chip,
  MenuItem,
  Pagination,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import dayjs from 'dayjs';
import { useApiResource } from 'hooks/useApiResource';
import {
  type ExecutionStatus,
  type WorkItem,
  listExecutionUpdates,
  listWorkItems,
} from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

const PAGE_SIZE = 20;

const STATUS_LABELS: Record<ExecutionStatus, string> = {
  TODO: 'À faire',
  IN_PROGRESS: 'En cours',
  BLOCKED: 'Bloqué',
  DONE: 'Terminé',
};

interface UpdatesSectionProps {
  projectId: string;
}

// Section journal des mises à jour d'exécution (lecture seule, filtrable par élément).
const UpdatesSection = ({ projectId }: UpdatesSectionProps) => {
  const [page, setPage] = useState(0);
  const [workItemFilter, setWorkItemFilter] = useState('');

  const { state: workItemsState } = useApiResource(
    () => listWorkItems(projectId, { page: 0, size: 500, sort: 'sortOrder,asc' }),
    [projectId],
  );
  const workItems: WorkItem[] = workItemsState.status === 'ready' ? workItemsState.data.items : [];
  const workItemNames = new Map(workItems.map((item) => [item.id, item.name]));

  const { state, reload } = useApiResource(
    () =>
      listExecutionUpdates(projectId, {
        page,
        size: PAGE_SIZE,
        ...(workItemFilter ? { workItemId: workItemFilter } : {}),
      }),
    [projectId, page, workItemFilter],
  );

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h6">Mises à jour d’exécution</Typography>
        <TextField
          select
          size="small"
          label="Filtrer par élément"
          value={workItemFilter}
          onChange={(event) => {
            setPage(0);
            setWorkItemFilter(event.target.value);
          }}
          sx={{ minWidth: 240 }}
        >
          <MenuItem value="">Tous les éléments</MenuItem>
          {workItems.map((item) => (
            <MenuItem key={item.id} value={item.id}>
              {item.name}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <AsyncSection
        state={state}
        emptyText="Aucune mise à jour enregistrée."
        forbiddenText="Vous n’avez pas les droits pour consulter les mises à jour."
        errorText="Les mises à jour n’ont pas pu être chargées."
        onRetry={reload}
      >
        {(result) => (
          <>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Élément</TableCell>
                    <TableCell align="right">Progression</TableCell>
                    <TableCell>Statut</TableCell>
                    <TableCell>Début réel</TableCell>
                    <TableCell>Fin réelle</TableCell>
                    <TableCell>Enregistrée le</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {result.items.map((update) => (
                    <TableRow key={update.id}>
                      <TableCell>
                        {workItemNames.get(update.workItemId) ?? update.workItemId}
                      </TableCell>
                      <TableCell align="right">
                        {update.progress != null ? `${Math.round(update.progress)} %` : '—'}
                      </TableCell>
                      <TableCell>
                        {update.status ? (
                          <Chip label={STATUS_LABELS[update.status]} size="small" />
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell>
                        {update.actualStart ? dayjs(update.actualStart).format('DD/MM/YYYY') : '—'}
                      </TableCell>
                      <TableCell>
                        {update.actualEnd ? dayjs(update.actualEnd).format('DD/MM/YYYY') : '—'}
                      </TableCell>
                      <TableCell>{dayjs(update.createdAt).format('DD/MM/YYYY HH:mm')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {result.totalPages > 1 ? (
              <Stack alignItems="center">
                <Pagination
                  count={result.totalPages}
                  page={page + 1}
                  onChange={(_, value) => setPage(value - 1)}
                  color="primary"
                />
              </Stack>
            ) : null}
          </>
        )}
      </AsyncSection>
    </Stack>
  );
};

export default UpdatesSection;
