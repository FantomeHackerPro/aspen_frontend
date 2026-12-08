import { useParams } from 'react-router';
import ModulePlaceholder from 'components/common/ModulePlaceholder';

export const OrganizationsPage = () => (
  <ModulePlaceholder
    icon="material-symbols:corporate-fare-outline"
    title="Organisations"
    description="Liste et gestion des organisations, membres et invitations — Project Management Service."
  />
);

export const OrganizationDetailPage = () => {
  const { id } = useParams();
  return (
    <ModulePlaceholder
      icon="material-symbols:corporate-fare-outline"
      title={`Organisation${id ? ` #${id}` : ''}`}
      description="Détail de l'organisation, membres et invitations."
    />
  );
};

export default OrganizationsPage;
