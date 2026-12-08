import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AuthStatus } from 'auth/types';
import { setAuthReturnTo } from 'lib/auth-return-to';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AuthCallback from './AuthCallback';

const authState = vi.hoisted(() => ({
  status: 'loading' as AuthStatus,
  login: vi.fn(),
}));

vi.mock('providers/AuthProvider', () => ({
  useAuth: () => authState,
}));

vi.mock('components/loading/PageLoader', () => ({
  default: () => <div data-testid="page-loader" />,
}));

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
};

const renderCallback = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/app" element={<div>APP</div>} />
        <Route path="/login" element={<div>LOGIN</div>} />
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );

describe('AuthCallback', () => {
  beforeEach(() => {
    sessionStorage.clear();
    authState.status = 'loading';
    authState.login = vi.fn();
  });

  it('affiche le loader pendant le traitement', () => {
    renderCallback('/auth/callback?code=abc&state=xyz');
    expect(screen.getByTestId('page-loader')).toBeInTheDocument();
  });

  it('redirige vers /app si authentifié sans page de retour', async () => {
    authState.status = 'authenticated';
    renderCallback('/auth/callback?code=abc&state=xyz');
    expect(await screen.findByText('APP')).toBeInTheDocument();
  });

  it('redirige vers la page mémorisée par RequireAuth', async () => {
    authState.status = 'authenticated';
    setAuthReturnTo('/app/projects/42');
    renderCallback('/auth/callback?code=abc&state=xyz');
    expect(await screen.findByTestId('location')).toHaveTextContent('/app/projects/42');
  });

  it('redirige vers /login si non authentifié', async () => {
    authState.status = 'unauthenticated';
    renderCallback('/auth/callback?code=abc&state=xyz');
    expect(await screen.findByText('LOGIN')).toBeInTheDocument();
  });

  it('affiche une erreur explicite si Keycloak renvoie ?error=', async () => {
    authState.status = 'unauthenticated';
    renderCallback('/auth/callback?error=access_denied&error_description=refused');
    expect(await screen.findByText('La connexion a échoué')).toBeInTheDocument();
    expect(screen.getByText(/access_denied/)).toBeInTheDocument();
    // Pas de redirection automatique vers /app ni /login.
    expect(screen.queryByText('APP')).not.toBeInTheDocument();
    expect(screen.queryByText('LOGIN')).not.toBeInTheDocument();
  });

  it('le bouton Réessayer relance login()', async () => {
    const user = userEvent.setup();
    authState.status = 'unauthenticated';
    renderCallback('/auth/callback?error=login_required');
    await user.click(await screen.findByRole('button', { name: 'Réessayer' }));
    expect(authState.login).toHaveBeenCalledTimes(1);
  });
});
