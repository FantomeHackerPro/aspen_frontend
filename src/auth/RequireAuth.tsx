import type { PropsWithChildren } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from 'providers/AuthProvider';
import paths from 'routes/paths';
import PageLoader from 'components/loading/PageLoader';

const RequireAuth = ({ children }: PropsWithChildren) => {
  const { status, accountStatus } = useAuth();

  if (status === 'loading') {
    return <PageLoader />;
  }

  if (status !== 'authenticated') {
    return <Navigate to={paths.login} replace />;
  }

  // Un login Keycloak réussi ne vaut pas compte ASPEN actif (PRD §8).
  if (
    accountStatus === 'pending' ||
    accountStatus === 'suspended' ||
    accountStatus === 'disabled'
  ) {
    return <Navigate to={`${paths.accessRequest}?reason=${accountStatus}`} replace />;
  }

  return <>{children}</>;
};

export default RequireAuth;
