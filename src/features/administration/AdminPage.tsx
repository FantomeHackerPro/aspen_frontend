import type { SyntheticEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Box, Paper, Stack, Tab, Tabs } from '@mui/material';
import paths from 'routes/paths';
import PageHeader from 'components/sections/user-table/PageHeader';
import IdentitiesSection from './IdentitiesSection';
import OperationsSection from './OperationsSection';

export const ADMIN_SECTIONS = ['identities', 'operations'] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

const isAdminSection = (value: string | undefined): value is AdminSection =>
  ADMIN_SECTIONS.includes(value as AdminSection);

// Administration de la plateforme : gestion des identités (cycle de vie) et
// supervision des opérations de compte interservices. Chaque action est
// doublée d'un contrôle backend — l'UI n'est qu'un confort (SEC-02/30).
const AdminPage = () => {
  const navigate = useNavigate();
  const { section } = useParams<{ section: string }>();
  const active: AdminSection = isAdminSection(section) ? section : 'identities';

  const handleChange = (_event: SyntheticEvent, value: AdminSection) => {
    navigate(`${paths.admin}/${value}`);
  };

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title="Administration"
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Administration', active: true },
        ]}
      />
      <Paper
        sx={{
          flex: 1,
          p: { xs: 2, md: 3 },
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Tabs value={active} onChange={handleChange} sx={{ mb: 2 }}>
          <Tab value="identities" label="Identités" />
          <Tab value="operations" label="Opérations de compte" />
        </Tabs>
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {active === 'identities' ? <IdentitiesSection /> : <OperationsSection />}
        </Box>
      </Paper>
    </Stack>
  );
};

export default AdminPage;
