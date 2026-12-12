import type { SyntheticEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Paper, Stack, Tab, Tabs } from '@mui/material';
import paths from 'routes/paths';
import PageHeader from 'components/sections/user-table/PageHeader';
import AvailabilitySection from './professional/AvailabilitySection';
import CertificationsSection from './professional/CertificationsSection';
import EducationsSection from './professional/EducationsSection';
import ExperiencesSection from './professional/ExperiencesSection';
import FilesSection from './professional/FilesSection';
import LanguagesSection from './professional/LanguagesSection';
import LinksSection from './professional/LinksSection';
import SkillsSection from './professional/SkillsSection';

const TABS = [
  { value: 'skills', label: 'Compétences', Component: SkillsSection },
  { value: 'experiences', label: 'Expériences', Component: ExperiencesSection },
  { value: 'educations', label: 'Formations', Component: EducationsSection },
  { value: 'certifications', label: 'Certifications', Component: CertificationsSection },
  { value: 'languages', label: 'Langues', Component: LanguagesSection },
  { value: 'links', label: 'Liens', Component: LinksSection },
  { value: 'availability', label: 'Disponibilité', Component: AvailabilitySection },
  { value: 'files', label: 'Fichiers', Component: FilesSection },
] as const;

type TabValue = (typeof TABS)[number]['value'];

const isTabValue = (value: string | null): value is TabValue =>
  TABS.some((tab) => tab.value === value);

// Profil professionnel complet : compétences, parcours, formations,
// certifications, langues, liens, disponibilité et fichiers — chacun adossé
// aux endpoints `/professional/me/*` et `/profile-files/me` de Identity.
const ProfessionalPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const active: TabValue = isTabValue(tabParam) ? tabParam : 'skills';
  const ActiveComponent = TABS.find((tab) => tab.value === active)?.Component ?? SkillsSection;

  const handleChange = (_event: SyntheticEvent, value: TabValue) => {
    setSearchParams(value === 'skills' ? {} : { tab: value }, { replace: true });
  };

  return (
    <Stack direction="column" height={1} spacing={2}>
      <PageHeader
        title="Profil professionnel"
        breadcrumb={[
          { label: 'Accueil', url: paths.app },
          { label: 'Profil', url: paths.profile },
          { label: 'Profil professionnel', active: true },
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
        <Tabs
          value={active}
          onChange={handleChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ mb: 2 }}
        >
          {TABS.map((tab) => (
            <Tab key={tab.value} value={tab.value} label={tab.label} />
          ))}
        </Tabs>
        <Stack sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <ActiveComponent />
        </Stack>
      </Paper>
    </Stack>
  );
};

export default ProfessionalPage;
