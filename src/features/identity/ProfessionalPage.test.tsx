import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfessionalPage from './ProfessionalPage';

const {
  listMySkillsMock,
  listSkillCatalogMock,
  addMySkillMock,
  deleteMySkillMock,
  listMyExperiencesMock,
  listMyEducationsMock,
  listMyCertificationsMock,
  listMyLanguagesMock,
  listLanguageCatalogMock,
  listMyLinksMock,
  getMyAvailabilityMock,
  listMyAvailabilityHistoryMock,
  listMyFilesMock,
  identityConfiguredMock,
} = vi.hoisted(() => ({
  listMySkillsMock: vi.fn(),
  listSkillCatalogMock: vi.fn(),
  addMySkillMock: vi.fn(),
  deleteMySkillMock: vi.fn(),
  listMyExperiencesMock: vi.fn(),
  listMyEducationsMock: vi.fn(),
  listMyCertificationsMock: vi.fn(),
  listMyLanguagesMock: vi.fn(),
  listLanguageCatalogMock: vi.fn(),
  listMyLinksMock: vi.fn(),
  getMyAvailabilityMock: vi.fn(),
  listMyAvailabilityHistoryMock: vi.fn(),
  listMyFilesMock: vi.fn(),
  identityConfiguredMock: { value: true },
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/identity/client', () => ({
  get identityConfigured() {
    return identityConfiguredMock.value;
  },
  listMySkills: (...args: unknown[]) => listMySkillsMock(...args),
  listSkillCatalog: (...args: unknown[]) => listSkillCatalogMock(...args),
  addMySkill: (...args: unknown[]) => addMySkillMock(...args),
  updateMySkill: vi.fn(),
  deleteMySkill: (...args: unknown[]) => deleteMySkillMock(...args),
  listMyExperiences: (...args: unknown[]) => listMyExperiencesMock(...args),
  addMyExperience: vi.fn(),
  updateMyExperience: vi.fn(),
  deleteMyExperience: vi.fn(),
  listMyEducations: (...args: unknown[]) => listMyEducationsMock(...args),
  addMyEducation: vi.fn(),
  updateMyEducation: vi.fn(),
  deleteMyEducation: vi.fn(),
  listMyCertifications: (...args: unknown[]) => listMyCertificationsMock(...args),
  addMyCertification: vi.fn(),
  updateMyCertification: vi.fn(),
  deleteMyCertification: vi.fn(),
  listMyLanguages: (...args: unknown[]) => listMyLanguagesMock(...args),
  listLanguageCatalog: (...args: unknown[]) => listLanguageCatalogMock(...args),
  addMyLanguage: vi.fn(),
  updateMyLanguage: vi.fn(),
  deleteMyLanguage: vi.fn(),
  listMyLinks: (...args: unknown[]) => listMyLinksMock(...args),
  addMyLink: vi.fn(),
  updateMyLink: vi.fn(),
  deleteMyLink: vi.fn(),
  getMyAvailability: (...args: unknown[]) => getMyAvailabilityMock(...args),
  listMyAvailabilityHistory: (...args: unknown[]) => listMyAvailabilityHistoryMock(...args),
  putMyAvailability: vi.fn(),
  listMyFiles: (...args: unknown[]) => listMyFilesMock(...args),
  initiateFileUpload: vi.fn(),
  completeFileUpload: vi.fn(),
  getMyFileDownload: vi.fn(),
  deleteMyFile: vi.fn(),
}));

const skillFixture = {
  id: 's1',
  skillId: 'cat-1',
  skillCode: 'JAVA',
  skillName: 'Java',
  category: 'Langages',
  customSkill: false,
  level: 'ADVANCED' as const,
  yearsOfExperience: 5,
  visibility: null,
  archived: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 10,
  totalElements: items.length,
  totalPages: 1,
  first: true,
  last: true,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/profile/professional']}>
      <ProfessionalPage />
    </MemoryRouter>,
  );

describe('ProfessionalPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    identityConfiguredMock.value = true;
    listMySkillsMock.mockResolvedValue([skillFixture]);
    listSkillCatalogMock.mockResolvedValue([]);
    listMyExperiencesMock.mockResolvedValue([]);
    listMyEducationsMock.mockResolvedValue([]);
    listMyCertificationsMock.mockResolvedValue([]);
    listMyLanguagesMock.mockResolvedValue([]);
    listLanguageCatalogMock.mockResolvedValue([]);
    listMyLinksMock.mockResolvedValue([]);
    getMyAvailabilityMock.mockRejectedValue(new Error('not found'));
    listMyAvailabilityHistoryMock.mockResolvedValue([]);
    listMyFilesMock.mockResolvedValue(pageOf([]));
  });

  it('affiche les compétences déclarées', async () => {
    renderPage();
    expect(await screen.findByText('Java — Langages')).toBeInTheDocument();
    expect(screen.getByText('Avancé')).toBeInTheDocument();
    expect(listMySkillsMock).toHaveBeenCalled();
  });

  it('change d’onglet vers les expériences', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('Java — Langages');
    await user.click(screen.getByRole('tab', { name: 'Expériences' }));
    expect(await screen.findByText('Aucune expérience déclarée.')).toBeInTheDocument();
    expect(listMyExperiencesMock).toHaveBeenCalled();
  });

  it('affiche un état d’erreur quand le service n’est pas configuré', async () => {
    identityConfiguredMock.value = false;
    renderPage();
    expect(
      await screen.findByText('Les compétences n’ont pas pu être chargées.'),
    ).toBeInTheDocument();
  });
});
