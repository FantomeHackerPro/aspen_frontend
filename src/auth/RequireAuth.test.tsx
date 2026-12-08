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

  it('redirige vers /access-request si compte suspendu', () => {
    authState.status = 'authenticated';
    authState.accountStatus = 'suspended';
    renderGuard();
    expect(screen.getByText('Page access-request')).toBeInTheDocument();
  });

  it('affiche le contenu si authentifié et compte actif', () => {
    authState.status = 'authenticated';
    authState.accountStatus = 'active';
    renderGuard();
    expect(screen.getByText('Contenu protégé')).toBeInTheDocument();
  });
});
