import { MemoryRouter, Route, Routes } from 'react-router';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountStatus, AuthStatus } from './types';
import RequireAuth from './RequireAuth';

const authState = vi.hoisted(() => ({
  status: 'loading' as AuthStatus,
  accountStatus: 'unknown' as AccountStatus,
}));

vi.mock('providers/AuthProvider', () => ({
  useAuth: () => authState,
}));

vi.mock('components/loading/PageLoader', () => ({
  default: () => <div data-testid="page-loader" />,
}));

const renderGuard = () =>
  render(
    <MemoryRouter initialEntries={['/app']}>
      <Routes>
        <Route
          path="/app"
          element={
            <RequireAuth>
              <div>Contenu protégé</div>
            </RequireAuth>
          }
        />
        <Route path="/login" element={<div>Page login</div>} />
        <Route path="/access-request" element={<div>Page access-request</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('RequireAuth', () => {
  beforeEach(() => {
    sessionStorage.clear();
    authState.status = 'loading';
    authState.accountStatus = 'unknown';
  });

  it('affiche un loader pendant l\u2019initialisation', () => {
    renderGuard();
    expect(screen.queryByText('Contenu protégé')).not.toBeInTheDocument();
    expect(screen.getByTestId('page-loader')).toBeInTheDocument();
  });

  it('redirige vers /login si non authentifié', () => {
    authState.status = 'unauthenticated';
    renderGuard();
    expect(screen.getByText('Page login')).toBeInTheDocument();
  });

  it('mémorise la page demandée pour le retour post-callback', () => {
    authState.status = 'unauthenticated';
    renderGuard();
    expect(sessionStorage.getItem('aspen.auth.returnTo')).toBe('/app');
  });

  it.each(['pending', 'rejected', 'suspended', 'disabled', 'provisioning_failed'] as const)(
    'redirige vers /access-request si compte %s',
    (status) => {
      authState.status = 'authenticated';
      authState.accountStatus = status;
      renderGuard();
      expect(screen.getByText('Page access-request')).toBeInTheDocument();
    },
  );

  it.each(['approved', 'active', 'unknown'] as const)(
    'affiche le contenu si compte %s',
    (status) => {
      authState.status = 'authenticated';
      authState.accountStatus = status;
      renderGuard();
      expect(screen.getByText('Contenu protégé')).toBeInTheDocument();
    },
  );
});
