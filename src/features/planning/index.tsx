import { useParams } from 'react-router';
import ModulePlaceholder from 'components/common/ModulePlaceholder';

const PlanningPage = () => {
  const { projectId } = useParams();
  return (
    <ModulePlaceholder
      icon="material-symbols:account-tree-outline"
      title="Planification"
      description={`WBS, activités, jalons et calendriers du projet${projectId ? ` #${projectId}` : ''}.`}
    />
  );
};

export default PlanningPage;
