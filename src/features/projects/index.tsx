import { useParams } from 'react-router';
import ModulePlaceholder from 'components/common/ModulePlaceholder';

export const ProjectsPage = () => (
  <ModulePlaceholder
    icon="material-symbols:folder-special-outline-rounded"
    title="Projets"
    description="Liste, création et cycle de vie des projets — Project Management Service."
  />
);

export const ProjectDetailPage = () => {
  const { projectId } = useParams();
  return (
    <ModulePlaceholder
      icon="material-symbols:folder-special-outline-rounded"
      title={`Projet${projectId ? ` #${projectId}` : ''}`}
      description="Vue d'ensemble du projet."
    />
  );
};

export default ProjectsPage;
