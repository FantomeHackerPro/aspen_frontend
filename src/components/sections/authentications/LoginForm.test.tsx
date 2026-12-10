import { MemoryRouter, Route, Routes } from 'react-router';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthError } from 'auth/types';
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
  loginWithPassword: vi.fn().mockResolvedValue(undefined),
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

const fillCredentials = (email = 'demo@aspen.local', password = 'Demo1234!') => {
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/mot de passe/i), { target: { value: password } });
};

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  sessionStorage.clear();
  useAuthMock.mockReturnValue(authValue());
});

describe('LoginForm', () => {
  it('affiche le formulaire classique et l’alternative Keycloak', () => {
    renderLogin();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/mot de passe/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter avec Keycloak' })).toBeInTheDocument();
  });

  it('soumet les identifiants (email trimé) au provider', async () => {
    const loginWithPassword = vi.fn().mockResolvedValue(undefined);
    useAuthMock.mockReturnValue(authValue({ loginWithPassword }));
    renderLogin();

    fillCredentials('  demo@aspen.local  ', 'Demo1234!');
    submit();

    await waitFor(() =>
      expect(loginWithPassword).toHaveBeenCalledWith('demo@aspen.local', 'Demo1234!'),
    );
  });

  it('vide le mot de passe et affiche un message générique en cas d’échec', async () => {
    const loginWithPassword = vi.fn().mockRejectedValue(new AuthError('INVALID_CREDENTIALS'));
    useAuthMock.mockReturnValue(authValue({ loginWithPassword }));
    renderLogin();

    fillCredentials();
    submit();

    expect(await screen.findByText('Identifiants incorrects.')).toBeInTheDocument();
    expect(screen.getByLabelText(/mot de passe/i)).toHaveValue('');
  });

  it('désactive les actions pendant la requête', async () => {
    let resolveLogin: () => void = () => undefined;
    const loginWithPassword = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveLogin = resolve;
        }),
    );
    useAuthMock.mockReturnValue(authValue({ loginWithPassword }));
    renderLogin();

    fillCredentials();
    submit();

    expect(screen.getByRole('button', { name: 'Connexion…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Se connecter avec Keycloak' })).toBeDisabled();

    await act(async () => {
      resolveLogin();
    });
  });

  it('redirige vers l’espace applicatif si la session est authentifiée', async () => {
    useAuthMock.mockReturnValue(authValue({ status: 'authenticated' }));
    renderLogin();
    await waitFor(() => expect(screen.getByText('APP-ROUTE')).toBeInTheDocument());
  });

  it('affiche le bouton Google quand l’IdP est activé', async () => {
    vi.stubEnv('VITE_OIDC_GOOGLE_ENABLED', 'true');
    const loginWithIdp = vi.fn();
    useAuthMock.mockReturnValue(authValue({ loginWithIdp }));
    renderLogin();

    expect(screen.getByRole('button', { name: 'Continuer avec Google' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continuer avec Google' }));
    expect(loginWithIdp).toHaveBeenCalledWith('google');
  });
});
