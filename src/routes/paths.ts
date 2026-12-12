export const rootPaths = {
  root: '/',
  app: '/app',
};

const paths = {
  root: rootPaths.root,
  app: rootPaths.app,

  // Espaces métier (PRD §7)
  profile: `${rootPaths.app}/profile`,
  professionalProfile: `${rootPaths.app}/profile/professional`,
  preferences: `${rootPaths.app}/preferences`,
  organizations: `${rootPaths.app}/organizations`,
  projects: `${rootPaths.app}/projects`,
  reports: `${rootPaths.app}/reports`,
  admin: `${rootPaths.app}/admin`,

  // Démonstration (dev uniquement)
  users: `${rootPaths.app}/users`,
  account: `${rootPaths.app}/account`,
  starter: `${rootPaths.app}/starter`,

  // Public
  login: '/login',
  accessRequest: '/access-request',
  callback: '/auth/callback',

  404: `/404`,
  403: `/403`,
};

export default paths;
