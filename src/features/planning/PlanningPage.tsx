import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { Alert, Button, CircularProgress, Paper, Stack, Tab, Tabs } from '@mui/material';
import { useApiResource } from 'hooks/useApiResource';
import paths from 'routes/paths';
import { ApiError } from 'services/http';
import {
  type Project,
  getProject,
  projectManagementConfigured,
  recalculateScheduling,
} from 'services/project-management/client';
import FeedbackState from 'components/common/FeedbackState';
import PageHeader from 'components/sections/user-table/PageHeader';
import BaselinesSection from './BaselinesSection';
import CalendarsSection from './CalendarsSection';
import ConstraintsSection from './ConstraintsSection';
import DependenciesSection from './DependenciesSection';
import MilestonesSection from './MilestonesSection';
import WorkItemsSection from './WorkItemsSection';

const TABS = [
  { key: 'wbs', label: 'Découpage (WBS)' },
  { key: 'milestones', label: 'Jalons' },
  { key: 'dependencies', label: 'Dépendances' },
  { key: 'constraints', label: 'Contraintes' },
  { key: 'calendars', label: 'Calendriers' },
  { key: 'baselines', label: 'Baselines' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const isTabKey = (value: string | null): value is TabKey => TABS.some((tab) => tab.key === value);

const PlanningPage = () => {
  const { projectId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab: TabKey = isTabKey(requestedTab) ? requestedTab : 'wbs';

  const { state: projectState } = useApiResource<Project | null>(async () => {
    if (!projectManagementConfigured || !projectId) return null;
    return getProject(projectId);
  }, [projectId]);

  const [recalculating, setRecalculating] = useState(false);
  const [recalcMessage, setRecalcMessage] = useState<{
    severity: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setRecalcMessage(null);
    try {
      const result = await recalculateScheduling(projectId);
      setRecalcMessage({
        severity: 'success',
        text: `Ordonnancement recalculé : ${result.updatedActivities} activité(s) mise(s) à jour${result.warnings.length > 0 ? `, ${result.warnings.length} avertissement(s)` : ''}.`,
      });
    } catch (error) {
      setRecalcMessage({
        severity: 'error',
        text:
          error instanceof ApiError && error.isForbidden
            ? 'Vous n’avez pas les droits pour recalculer l’ordonnancement.'
            : 'Le recalcul a échoué. Réessayez.',
      });
    } finally {
      setRecalculating(false);
    }
  };

  const project = projectState.status === 'ready' ? projectState.data : null;
  const projectName = project?.name ?? projectId;

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title={`Planification — ${projectName}`}
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Projets', url: paths.projects },
          { label: projectName, url: `${paths.projects}/${projectId}` },
          { label: 'Planification', active: true },
        ]}
        actionComponent={
          <Button
            variant="soft"
            color="primary"
            onClick={() => void handleRecalculate()}
            disabled={recalculating || !projectManagementConfigured}
          >
            {recalculating ? 'Recalcul…' : 'Recalculer l’ordonnancement'}
          </Button>
        }
      />
      {recalcMessage ? <Alert severity={recalcMessage.severity}>{recalcMessage.text}</Alert> : null}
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
                  if (value === 'wbs') next.delete('tab');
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
            {activeTab === 'wbs' ? <WorkItemsSection projectId={projectId} /> : null}
            {activeTab === 'milestones' ? <MilestonesSection projectId={projectId} /> : null}
            {activeTab === 'dependencies' ? <DependenciesSection projectId={projectId} /> : null}
            {activeTab === 'constraints' ? <ConstraintsSection projectId={projectId} /> : null}
            {activeTab === 'calendars' ? <CalendarsSection projectId={projectId} /> : null}
            {activeTab === 'baselines' ? <BaselinesSection projectId={projectId} /> : null}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
};

export default PlanningPage;
