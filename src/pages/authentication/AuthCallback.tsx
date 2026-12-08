import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from 'providers/AuthProvider';
import paths from 'routes/paths';
import PageLoader from 'components/loading/PageLoader';

// keycloak-js traite le ?code&state au moment de init() ; cette page ne fait que
// rediriger vers la destination finale une fois le statut connu.
const AuthCallback = () => {
  const navigate = useNavigate();
  const { status } = useAuth();

  useEffect(() => {
    if (status === 'authenticated') {
      navigate(paths.app, { replace: true });
    } else if (status === 'unauthenticated' || status === 'unconfigured') {
      navigate(paths.login, { replace: true });
    }
  }, [status, navigate]);

  return <PageLoader />;
};

export default AuthCallback;
