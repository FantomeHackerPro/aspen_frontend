import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CircularProgress,
  MenuItem,
  Paper,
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
import paths from 'routes/paths';
import { ApiError, type Page } from 'services/http';
import {
  type ProgressEntry,
  type Project,
  type ProjectDashboard,
  type ScheduleView,
  exportProjectReport,
  getProjectDashboard,
  getScheduleView,
  listProjects,
  listReportProgress,
  projectManagementConfigured,
} from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';

const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);
const formatDate = (value?: string | null) => (value ? dayjs(value).format('DD/MM/YYYY') : '—');

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const ReportsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [exporting, setExporting] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<{
    severity: 'success' | 'error';
    text: string;
  } | null>(null);

  const { state: projectsState } = useApiResource<Page<Project>>(
    () =>
      projectManagementConfigured
        ? listProjects({ page: 0, size: 100, sort: 'name,asc' })
        : Promise.resolve({
            items: [],
            page: 0,
            size: 0,
            totalElements: 0,
            totalPages: 0,
            first: true,
            last: true,
          }),
    [],
  );

  const projects = projectsState.status === 'ready' ? projectsState.data.items : [];
  const requestedProject = searchParams.get('project');
  const projectId = projects.some((project) => project.id === requestedProject)
    ? (requestedProject as string)
    : (projects[0]?.id ?? '');

  const { state: dashboardState, reload: reloadDashboard } =
    useApiResource<ProjectDashboard | null>(
      async () => (projectId ? getProjectDashboard(projectId) : null),
      [projectId],
    );
  const { state: scheduleState, reload: reloadSchedule } = useApiResource<ScheduleView | null>(
    async () => (projectId ? getScheduleView(projectId) : null),
    [projectId],
  );
  const { state: progressState, reload: reloadProgress } = useApiResource<ProgressEntry[] | null>(
    async () => (projectId ? listReportProgress(projectId) : null),
    [projectId],
  );

  const projectName = useMemo(
    () => projects.find((project) => project.id === projectId)?.name ?? projectId,
    [projects, projectId],
  );

  const handleExport = async () => {
    if (!projectId) return;
    setExporting(true);
    setExportFeedback(null);
    try {
      const blob = await exportProjectReport(projectId, { format: 'pdf' });
      downloadBlob(blob, `rapport-projet-${projectId}.pdf`);
      setExportFeedback({ severity: 'success', text: 'Rapport exporté.' });
    } catch (error) {
      setExportFeedback({
        severity: 'error',
        text:
          error instanceof ApiError && error.isForbidden
            ? 'Vous n’avez pas les droits pour exporter ce rapport.'
            : 'L’export a échoué. Réessayez.',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title="Rapports"
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Rapports', active: true },
        ]}
        actionComponent={
          <Button
            variant="contained"
            onClick={() => void handleExport()}
            disabled={exporting || !projectId}
          >
            {exporting ? 'Export…' : 'Exporter le rapport (PDF)'}
          </Button>
        }
      />
      {exportFeedback ? (
        <Alert severity={exportFeedback.severity}>{exportFeedback.text}</Alert>
      ) : null}
      {!projectManagementConfigured ? (
        <FeedbackState
          kind="info"
          title="Service projets non configuré"
          description="L’API Project Management n’est pas configurée pour cet environnement."
        />
      ) : projectsState.status === 'loading' ? (
        <Stack alignItems="center" sx={{ py: 10 }}>
          <CircularProgress />
        </Stack>
      ) : projectsState.status === 'error' ? (
        <FeedbackState
          kind="error"
          title="Chargement impossible"
          description="La liste des projets n’a pas pu être chargée."
        />
      ) : projects.length === 0 ? (
        <FeedbackState
          kind="empty"
          title="Aucun projet"
          description="Créez d’abord un projet pour générer des rapports."
          actionLabel="Voir les projets"
          actionHref={paths.projects}
        />
      ) : (
        <Stack spacing={3} sx={{ overflow: 'auto' }}>
          <TextField
            select
            size="small"
            label="Projet"
            value={projectId}
            onChange={(event) =>
              setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.set('project', event.target.value);
                return next;
              })
            }
            sx={{ maxWidth: 360 }}
          >
            {projects.map((project) => (
              <MenuItem key={project.id} value={project.id}>
                {project.name}
              </MenuItem>
            ))}
          </TextField>

          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Synthèse — {projectName}
            </Typography>
            <AsyncSection
              state={dashboardState}
              emptyText="Aucune donnée de synthèse."
              forbiddenText="Vous n’avez pas les droits pour consulter ce rapport."
              errorText="La synthèse n’a pas pu être chargée."
              onRetry={reloadDashboard}
              isEmpty={(dashboard) => dashboard === null}
            >
              {(dashboard) =>
                dashboard ? (
                  <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                    <SummaryCard label="Éléments" value={String(dashboard.totalWorkItems)} />
                    <SummaryCard label="Terminés" value={String(dashboard.completedWorkItems)} />
                    <SummaryCard label="En cours" value={String(dashboard.startedWorkItems)} />
                    <SummaryCard label="En retard" value={String(dashboard.lateWorkItems)} />
                    <SummaryCard
                      label="Progression globale"
                      value={`${Math.round(dashboard.overallProgress)} %`}
                    />
                    {dashboard.budget.map((summary) => (
                      <SummaryCard
                        key={summary.currency}
                        label={`Budget ${summary.currency}`}
                        value={formatAmount(summary.budgetTotal, summary.currency)}
                        hint={`Réel : ${formatAmount(summary.actualCostTotal, summary.currency)} (écart ${formatAmount(summary.variance, summary.currency)})`}
                      />
                    ))}
                  </Stack>
                ) : null
              }
            </AsyncSection>
          </Paper>

          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Planning prévisionnel / réel
            </Typography>
            <AsyncSection
              state={scheduleState}
              emptyText="Aucune ligne de planning."
              forbiddenText="Vous n’avez pas les droits pour consulter ce rapport."
              errorText="Le planning n’a pas pu être chargé."
              onRetry={reloadSchedule}
              isEmpty={(view) => view === null || view.rows.length === 0}
            >
              {(view) =>
                view ? (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Élément</TableCell>
                          <TableCell>Statut</TableCell>
                          <TableCell>Début prévu</TableCell>
                          <TableCell>Fin prévue</TableCell>
                          <TableCell>Début réel</TableCell>
                          <TableCell>Fin réelle</TableCell>
                          <TableCell align="right">%</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {view.rows.map((row) => (
                          <TableRow key={row.workItemId}>
                            <TableCell>{row.name}</TableCell>
                            <TableCell>{row.status}</TableCell>
                            <TableCell>{formatDate(row.plannedStart)}</TableCell>
                            <TableCell>{formatDate(row.plannedEnd)}</TableCell>
                            <TableCell>{formatDate(row.actualStart)}</TableCell>
                            <TableCell>{formatDate(row.actualEnd)}</TableCell>
                            <TableCell align="right">
                              {row.progress != null ? `${Math.round(row.progress)} %` : '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : null
              }
            </AsyncSection>
          </Paper>

          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Avancement par élément
            </Typography>
            <AsyncSection
              state={progressState}
              emptyText="Aucun avancement à afficher."
              forbiddenText="Vous n’avez pas les droits pour consulter ce rapport."
              errorText="L’avancement n’a pas pu être chargé."
              onRetry={reloadProgress}
              isEmpty={(entries) => entries === null || entries.length === 0}
            >
              {(entries) =>
                entries ? (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Élément</TableCell>
                          <TableCell align="right">Progression</TableCell>
                          <TableCell>Statut</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {entries.map((entry) => (
                          <TableRow key={entry.workItemId}>
                            <TableCell>{entry.name}</TableCell>
                            <TableCell align="right">
                              {entry.progress != null ? `${Math.round(entry.progress)} %` : '—'}
                            </TableCell>
                            <TableCell>{entry.status ?? '—'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : null
              }
            </AsyncSection>
          </Paper>
        </Stack>
      )}
    </Stack>
  );
};

interface SummaryCardProps {
  label: string;
  value: string;
  hint?: string;
}

const SummaryCard = ({ label, value, hint }: SummaryCardProps) => (
  <Card variant="outlined" sx={{ minWidth: 160, flex: '1 1 160px' }}>
    <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h6">{value}</Typography>
      {hint ? (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      ) : null}
    </CardContent>
  </Card>
);

export default ReportsPage;
