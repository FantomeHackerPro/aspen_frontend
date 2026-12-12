import { Typography } from '@mui/material';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useApiResource } from 'hooks/useApiResource';
import { listBudgetVariances } from 'services/project-management/client';
import { AsyncSection } from 'components/common/AsyncSection';

interface VarianceSectionProps {
  projectId: string;
}

const formatAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);

// Section écarts : budget vs coûts réels agrégé par devise (lecture seule).
const VarianceSection = ({ projectId }: VarianceSectionProps) => {
  const { state, reload } = useApiResource(() => listBudgetVariances(projectId), [projectId]);

  return (
    <AsyncSection
      state={state}
      emptyText="Aucun écart à afficher."
      forbiddenText="Vous n’avez pas les droits pour consulter les écarts budgétaires."
      errorText="Les écarts budgétaires n’ont pas pu être chargés."
      onRetry={reload}
    >
      {(variances) => (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
            Écart = coûts réels − budget, par devise.
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Devise</TableCell>
                  <TableCell align="right">Budget total</TableCell>
                  <TableCell align="right">Coûts prévus</TableCell>
                  <TableCell align="right">Coûts réels</TableCell>
                  <TableCell align="right">Écart</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {variances.map((variance) => (
                  <TableRow key={variance.currency}>
                    <TableCell>{variance.currency}</TableCell>
                    <TableCell align="right">
                      {formatAmount(variance.budgetTotal, variance.currency)}
                    </TableCell>
                    <TableCell align="right">
                      {formatAmount(variance.plannedCostTotal, variance.currency)}
                    </TableCell>
                    <TableCell align="right">
                      {formatAmount(variance.actualCostTotal, variance.currency)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{
                        color:
                          variance.variance > 0
                            ? 'error.main'
                            : variance.variance < 0
                              ? 'success.main'
                              : 'text.primary',
                        fontWeight: 600,
                      }}
                    >
                      {formatAmount(variance.variance, variance.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </AsyncSection>
  );
};

export default VarianceSection;
