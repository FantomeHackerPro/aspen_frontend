import { MemoryRouter, Route, Routes } from 'react-router';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginForm from './LoginForm';

// useAuth mocké : on teste le formulaire, pas le provider (couvert ailleurs).
const useAuthMock = vi.hoisted(() => vi.fn());

vi.mock('providers/AuthProvider', () => ({ useAuth: useAuthMock }));

const authValue = (overrides: Record<string, unknown> = {}) => ({
  status: 'unauthenticated',
  user: null,
  accountStatus: 'unknown',
  login: vi.fn(),
  loginWithIdp: vi.fn(),
  logout: vi.fn(),
  getAccessToken: vi.fn().mockResolvedValue(null),
  ...overrides,
});

const renderLogin = () =>
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginForm />} />
        <Route path="/app" element={<div>APP-ROUTE</div>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  sessionStorage.clear();
  useAuthMock.mockReturnValue(authValue());
});

describe('LoginForm', () => {
  it('affiche le bouton de connexion Keycloak et aucun formulaire mot de passe', () => {
    renderLogin();
    expect(screen.getByRole('button', { name: 'Se connecter avec Keycloak' })).toBeInTheDocument();
    // Connexion SSO uniquement : plus aucun champ email/mot de passe (AUR-011).
    expect(screen.queryByLabelText(/mot de passe/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
  });

  it('déclenche la connexion Keycloak au clic', () => {
    const login = vi.fn();
    useAuthMock.mockReturnValue(authValue({ login }));
    renderLogin();

    fireEvent.click(screen.getByRole('button', { name: 'Se connecter avec Keycloak' }));
    expect(login).toHaveBeenCalled();
  });

  it('désactive les actions pendant l’initialisation de la session', () => {
    useAuthMock.mockReturnValue(authValue({ status: 'loading' }));
    renderLogin();

    expect(screen.getByRole('button', { name: 'Vérification de la session…' })).toBeDisabled();
  });

  it('affiche un avertissement si la configuration OIDC est absente', () => {
    useAuthMock.mockReturnValue(authValue({ status: 'unconfigured' }));
    renderLogin();

    expect(screen.getByText(/La connexion OIDC n.est pas configurée/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter avec Keycloak' })).toBeDisabled();
  });

  it('redirige vers l’espace applicatif si la session est authentifiée', async () => {
    useAuthMock.mockReturnValue(authValue({ status: 'authenticated' }));
    renderLogin();
    await waitFor(() => expect(screen.getByText('APP-ROUTE')).toBeInTheDocument());
  });

  it('affiche le bouton Google quand l’IdP est activé', () => {
    vi.stubEnv('VITE_OIDC_GOOGLE_ENABLED', 'true');
    const loginWithIdp = vi.fn();
    useAuthMock.mockReturnValue(authValue({ loginWithIdp }));
    renderLogin();

    expect(screen.getByRole('button', { name: 'Continuer avec Google' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continuer avec Google' }));
    expect(loginWithIdp).toHaveBeenCalledWith('google');
  });
});
