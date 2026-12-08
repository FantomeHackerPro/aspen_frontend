import { useParams } from 'react-router';
import ModulePlaceholder from 'components/common/ModulePlaceholder';

const FinancePage = () => {
  const { projectId } = useParams();
  return (
    <ModulePlaceholder
      icon="material-symbols:account-balance-outline"
      title="Finances"
      description={`Budgets, coûts et indicateurs financiers du projet${projectId ? ` #${projectId}` : ''}.`}
    />
  );
};

export default FinancePage;
