import { Suspense, lazy } from 'react';
import { Navigate, Outlet, RouteObject, createBrowserRouter, useLocation } from 'react-router';
import App from 'App';
import RequireAuth from 'auth/RequireAuth';
import AuthLayout from 'layouts/auth-layout';
import MainLayout from 'layouts/main-layout';
import Page404 from 'pages/errors/Page404';
import PageForbidden from 'pages/errors/PageForbidden';
import PageLoader from 'components/loading/PageLoader';
import paths from './paths';

const isDev = import.meta.env.DEV;

const Analytics = lazy(() => import('pages/dashboard/Analytics'));
const Welcome = lazy(() => import('pages/dashboard/Welcome'));
const UserList = lazy(() => import('pages/users/UserList'));
const Starter = lazy(() => import('pages/others/Starter'));
const Account = lazy(() => import('pages/others/Account'));

const Login = lazy(() => import('pages/authentication/Login'));
const AccessRequest = lazy(() => import('pages/authentication/AccessRequest'));
const AuthCallback = lazy(() => import('pages/authentication/AuthCallback'));

const ProfilePage = lazy(() => import('features/identity'));
const PreferencesPage = lazy(() =>
  import('features/identity').then((m) => ({ default: m.PreferencesPage })),
);
const ProfessionalPage = lazy(() =>
  import('features/identity').then((m) => ({ default: m.ProfessionalPage })),
);
const OrganizationsPage = lazy(() => import('features/organizations'));
const OrganizationDetailPage = lazy(() =>
  import('features/organizations').then((m) => ({ default: m.OrganizationDetailPage })),
);
const ProjectsPage = lazy(() => import('features/projects'));
const ProjectDetailPage = lazy(() =>
  import('features/projects').then((m) => ({ default: m.ProjectDetailPage })),
);
const PlanningPage = lazy(() => import('features/planning'));
const ResourcesPage = lazy(() => import('features/resources'));
const FinancePage = lazy(() => import('features/finance'));
const ExecutionPage = lazy(() => import('features/execution'));
const ReportsPage = lazy(() => import('features/reporting'));
const AdminPage = lazy(() => import('features/administration'));

export const SuspenseOutlet = () => {
  const location = useLocation();

  return (
    <Suspense key={location.pathname} fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  );
};

// Pages de démonstration Aurora : accessibles uniquement en développement (AUR-019).
const demoRoutes: RouteObject[] = isDev
  ? [
      {
        path: paths.users,
        element: <UserList />,
      },
      {
        path: paths.account,
        element: <Account />,
      },
      {
        path: paths.starter,
        element: <Starter />,
      },
    ]
  : [];

export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      {
        element: (
          <AuthLayout>
            <SuspenseOutlet />
          </AuthLayout>
        ),
        children: [
          {
            path: paths.login,
            element: <Login />,
          },
          {
            path: paths.accessRequest,
            element: <AccessRequest />,
          },
        ],
      },
      {
        // Callback OIDC : keycloak-js traite ?code&state lors de init(), la page
        // ne fait que rediriger (PRD §8).
        path: paths.callback,
        element: <AuthCallback />,
      },
      {
        path: paths.app,
        element: (
          <RequireAuth>
            <MainLayout>
              <SuspenseOutlet />
            </MainLayout>
          </RequireAuth>
        ),
        children: [
          {
            index: true,
            element: isDev ? <Analytics /> : <Welcome />,
          },
          // Domaines métier (PRD §7) — écrans « contrat à confirmer » en attendant les OpenAPI.
          { path: 'profile', element: <ProfilePage /> },
          { path: 'profile/professional', element: <ProfessionalPage /> },
          { path: 'preferences', element: <PreferencesPage /> },
          { path: 'organizations', element: <OrganizationsPage /> },
          { path: 'organizations/:id', element: <OrganizationDetailPage /> },
          { path: 'projects', element: <ProjectsPage /> },
          { path: 'projects/:projectId', element: <ProjectDetailPage /> },
          { path: 'projects/:projectId/planning', element: <PlanningPage /> },
          { path: 'projects/:projectId/resources', element: <ResourcesPage /> },
          { path: 'projects/:projectId/finance', element: <FinancePage /> },
          { path: 'projects/:projectId/execution', element: <ExecutionPage /> },
          { path: 'reports', element: <ReportsPage /> },
          { path: 'admin', element: <AdminPage /> },
          { path: 'admin/:section', element: <AdminPage /> },
          ...demoRoutes,
        ],
      },
      {
        path: paths.root,
        element: <Navigate to={paths.app} replace />,
      },
      {
        path: paths['404'],
        element: <Page404 />,
      },
      {
        path: paths['403'],
        element: <PageForbidden />,
      },
      {
        path: '*',
        element: <Page404 />,
      },
    ],
  },
];

const router = createBrowserRouter(routes, {
  basename: import.meta.env.MODE === 'production' ? import.meta.env.VITE_BASENAME : '/',
});

export default router;
