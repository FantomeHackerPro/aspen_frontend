import { MemoryRouter } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PreferencesPage from './PreferencesPage';

const {
  getMyPreferencesMock,
  getMyVisibilityMock,
  updateMyPreferencesMock,
  patchMyFieldVisibilityMock,
  identityConfiguredMock,
} = vi.hoisted(() => ({
  getMyPreferencesMock: vi.fn(),
  getMyVisibilityMock: vi.fn(),
  updateMyPreferencesMock: vi.fn(),
  patchMyFieldVisibilityMock: vi.fn(),
  identityConfiguredMock: { value: true },
}));

vi.mock('providers/BreakpointsProvider', () => ({
  useBreakpoints: () => ({ up: () => true, down: () => false }),
}));

vi.mock('services/identity/client', () => ({
  get identityConfigured() {
    return identityConfiguredMock.value;
  },
  getMyPreferences: (...args: unknown[]) => getMyPreferencesMock(...args),
  getMyVisibility: (...args: unknown[]) => getMyVisibilityMock(...args),
  updateMyPreferences: (...args: unknown[]) => updateMyPreferencesMock(...args),
  patchMyFieldVisibility: (...args: unknown[]) => patchMyFieldVisibilityMock(...args),
}));

const prefsFixture = {
  id: 'pref1',
  userId: 'u1',
  preferredLocale: 'fr',
  notificationSettings: {},
  notificationSyncStatus: 'SYNCED' as const,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const visibilityFixture = {
  userId: 'u1',
  overallVisibility: 'ORGANIZATION' as const,
  effectiveRules: { EMAIL: 'PRIVATE' },
  rules: [
    {
      fieldKey: 'EMAIL' as const,
      visibility: 'PRIVATE' as const,
      defaultApplied: false,
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      fieldKey: 'SKILLS' as const,
      visibility: 'ORGANIZATION' as const,
      defaultApplied: true,
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ],
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/app/preferences']}>
      <PreferencesPage />
    </MemoryRouter>,
  );

describe('PreferencesPage', () => {
  beforeEach(() => {
    getMyPreferencesMock.mockReset().mockResolvedValue(prefsFixture);
    getMyVisibilityMock.mockReset().mockResolvedValue(visibilityFixture);
    updateMyPreferencesMock.mockReset();
    patchMyFieldVisibilityMock.mockReset();
    identityConfiguredMock.value = true;
  });

  it('affiche la langue et les règles de visibilité', async () => {
    renderPage();

    expect(await screen.findByText('E-mail')).toBeInTheDocument();
    expect(screen.getByText('Compétences')).toBeInTheDocument();
    expect(screen.getByText(/Visibilité globale/)).toBeInTheDocument();
  });

  it('enregistre la langue préférée', async () => {
    updateMyPreferencesMock.mockResolvedValue(prefsFixture);
    renderPage();
    await screen.findByText('E-mail');

    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByText('Préférences enregistrées.')).toBeInTheDocument();
    expect(updateMyPreferencesMock).toHaveBeenCalledWith({ preferredLocale: 'fr' });
  });

  it('met à jour la visibilité d’un champ', async () => {
    patchMyFieldVisibilityMock.mockResolvedValue(visibilityFixture.rules[0]);
    renderPage();
    await screen.findByText('E-mail');

    const selects = screen.getAllByRole('combobox');
    // selects[0] = langue préférée ; selects[1] = visibilité du champ EMAIL.
    await userEvent.click(selects[1]);
    await userEvent.click(await screen.findByRole('option', { name: 'Projet' }));

    expect(patchMyFieldVisibilityMock).toHaveBeenCalledWith('EMAIL', 'PROJECT');
  });
});
