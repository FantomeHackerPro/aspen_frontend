import { useParams, useSearchParams } from 'react-router';
import { CircularProgress, Paper, Stack, Tab, Tabs } from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import paths from 'routes/paths';
import {
  type Project,
  getProject,
  projectManagementConfigured,
} from 'services/project-management/client';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';
import ProgressSection from './ProgressSection';
import ScheduleSection from './ScheduleSection';
import UpdatesSection from './UpdatesSection';
import VariancesSection from './VariancesSection';

const TABS = [
  { key: 'progress', label: 'Avancement' },
  { key: 'schedule', label: 'Planning réel' },
  { key: 'variances', label: 'Écarts' },
  { key: 'updates', label: 'Mises à jour' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const isTabKey = (value: string | null): value is TabKey => TABS.some((tab) => tab.key === value);

const ExecutionPage = () => {
  const { projectId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab: TabKey = isTabKey(requestedTab) ? requestedTab : 'progress';

  const { state: projectState } = useApiResource<Project | null>(async () => {
    if (!projectManagementConfigured || !projectId) return null;
    return getProject(projectId);
  }, [projectId]);

  const project = projectState.status === 'ready' ? projectState.data : null;
  const projectName = project?.name ?? projectId;

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title={`Exécution — ${projectName}`}
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Projets', url: paths.projects },
          { label: projectName, url: `${paths.projects}/${projectId}` },
          { label: 'Exécution', active: true },
        ]}
      />
      {!projectManagementConfigured ? (
        <FeedbackState
          kind="info"
          title="Service projets non configuré"
          description="L’API Project Management n’est pas configurée pour cet environnement."
        />
      ) : projectState.status === 'loading' ? (
        <Stack alignItems="center" sx={{ py: 10 }}>
          <CircularProgress />
        </Stack>
      ) : projectState.status === 'error' || project === null ? (
        <FeedbackState
          kind="error"
          title="Projet introuvable"
          description="Ce projet n’existe pas ou n’est pas accessible."
          actionLabel="Retour aux projets"
          actionHref={paths.projects}
        />
      ) : (
        <Paper sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Tabs
            value={activeTab}
            onChange={(_, value: TabKey) =>
              setSearchParams(
                (current) => {
                  const next = new URLSearchParams(current);
                  if (value === 'progress') next.delete('tab');
                  else next.set('tab', value);
                  return next;
                },
                { replace: true },
              )
            }
            variant="scrollable"
            scrollButtons="auto"
            sx={{ borderBottom: 1, borderColor: 'divider', px: { xs: 1, md: 2 } }}
          >
            {TABS.map((tab) => (
              <Tab key={tab.key} value={tab.key} label={tab.label} />
            ))}
          </Tabs>
          <Stack sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: { xs: 2, md: 3 } }}>
            {activeTab === 'progress' ? <ProgressSection projectId={projectId} /> : null}
            {activeTab === 'schedule' ? <ScheduleSection projectId={projectId} /> : null}
            {activeTab === 'variances' ? <VariancesSection projectId={projectId} /> : null}
            {activeTab === 'updates' ? <UpdatesSection projectId={projectId} /> : null}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
};

export default ExecutionPage;
