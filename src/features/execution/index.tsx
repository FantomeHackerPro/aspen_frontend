import { useParams } from 'react-router';
import ModulePlaceholder from 'components/common/ModulePlaceholder';

const ExecutionPage = () => {
  const { projectId } = useParams();
  return (
    <ModulePlaceholder
      icon="material-symbols:monitoring-outline"
      title="Exécution"
      description={`Suivi d'avancement et indicateurs d'exécution du projet${projectId ? ` #${projectId}` : ''}.`}
    />
  );
};

export default ExecutionPage;
