import { useParams } from 'react-router';
import ModulePlaceholder from 'components/common/ModulePlaceholder';

const ResourcesPage = () => {
  const { projectId } = useParams();
  return (
    <ModulePlaceholder
      icon="material-symbols:group-outline"
      title="Ressources"
      description={`Ressources, affectations et disponibilités du projet${projectId ? ` #${projectId}` : ''}.`}
    />
  );
};

export default ResourcesPage;
