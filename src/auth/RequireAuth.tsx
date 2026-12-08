import type { PropsWithChildren } from 'react';
import { Navigate, useLocation } from 'react-router';
import { setAuthReturnTo } from 'lib/auth-return-to';
import { useAuth } from 'providers/AuthProvider';
import paths from 'routes/paths';
import PageLoader from 'components/loading/PageLoader';
import { isAccountBlocked } from './account';

const RequireAuth = ({ children }: PropsWithChildren) => {
  const { status, accountStatus } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <PageLoader />;
  }

  if (status !== 'authenticated') {
    // Mémorise la page demandée pour y revenir après le callback OIDC (KCF-007).
    setAuthReturnTo(`${location.pathname}${location.search}`);
    return <Navigate to={paths.login} replace />;
  }

  // Un login Keycloak réussi ne vaut pas compte ASPEN actif (PRD §8).
  if (isAccountBlocked(accountStatus)) {
    return <Navigate to={`${paths.accessRequest}?reason=${accountStatus}`} replace />;
  }

  return <>{children}</>;
};

export default RequireAuth;
