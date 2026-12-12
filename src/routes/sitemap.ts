import { HTMLAttributeAnchorTarget } from 'react';
import { SxProps } from '@mui/material';
import paths from './paths';

export interface SubMenuItem {
  name: string;
  pathName: string;
  key?: string;
  selectionPrefix?: string;
  path?: string;
  target?: HTMLAttributeAnchorTarget;
  active?: boolean;
  icon?: string;
  iconSx?: SxProps;
  items?: SubMenuItem[];
}

export interface MenuItem {
  id: string;
  key?: string; // used for the locale
  subheader?: string;
  icon: string;
  target?: HTMLAttributeAnchorTarget;
  iconSx?: SxProps;
  items: SubMenuItem[];
}

// Pages de démonstration Aurora : visibles uniquement en développement (AUR-019).
const isDev = import.meta.env.DEV;

const demoGroup: MenuItem = {
  id: 'demo',
  icon: 'material-symbols:view-quilt-outline',
  items: [
    {
      name: 'Users',
      path: paths.users,
      pathName: 'users',
      icon: 'material-symbols:account-box-outline',
      active: true,
    },
    {
      name: 'Account',
      key: 'account',
      path: paths.account,
      pathName: 'account',
      active: true,
      icon: 'material-symbols:admin-panel-settings-outline-rounded',
    },
    {
      name: 'Starter',
      path: paths.starter,
      pathName: 'starter',
      icon: 'material-symbols:play-circle-outline-rounded',
      active: true,
    },
    {
      name: 'Error 404',
      pathName: 'error',
      active: true,
      icon: 'material-symbols:warning-outline-rounded',
      path: paths[404],
    },
    {
      name: 'Multi level',
      pathName: 'multi-level',
      icon: 'material-symbols:layers-outline-rounded',
      active: true,
      items: [
        {
          name: 'Level two (1)',
          path: '#!',
          pathName: 'multi-level-2',
          active: true,
        },
        {
          name: 'Level two (2)',
          pathName: 'multi-level-3',
          active: true,
          items: [
            {
              name: 'Level three (1)',
              path: '#!',
              pathName: 'multi-level-item-3',
              active: true,
            },
            {
              name: 'Level three (2)',
              path: '#!',
              pathName: 'multi-level-item-4',
              active: true,
            },
          ],
        },
        {
          name: 'Level two (3)',
          pathName: 'multi-level-4',
          active: true,
          items: [
            {
              name: 'Level three (3)',
              path: '#!',
              pathName: 'multi-level-item-6',
              active: true,
            },
            {
              name: 'Level three (4)',
              pathName: 'multi-level-item-7',
              active: true,
              items: [
                {
                  name: 'Level four (1)',
                  path: '#!',
                  pathName: 'multi-level-item-8',
                  active: true,
                },
                {
                  name: 'Level four (2)',
                  pathName: 'multi-level-item-9',
                  active: true,
                  items: [
                    {
                      name: 'Level five (1)',
                      path: '#!',
                      pathName: 'multi-level-item-10',
                      active: true,
                    },
                    {
                      name: 'Level five (2)',
                      path: '#!',
                      pathName: 'multi-level-item-11',
                      active: true,
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const sitemap: MenuItem[] = [
  {
    id: 'general',
    icon: 'material-symbols:home-outline-rounded',
    items: [
      {
        name: 'Tableau de bord',
        path: paths.app,
        pathName: 'dashboard',
        icon: 'material-symbols:query-stats-rounded',
        active: true,
      },
      {
        name: 'Profil',
        path: paths.profile,
        pathName: 'profile',
        icon: 'material-symbols:account-circle-outline',
        active: true,
        items: [
          {
            name: 'Profil professionnel',
            path: paths.professionalProfile,
            pathName: 'professional',
            active: true,
          },
        ],
      },
      {
        name: 'Préférences',
        path: paths.preferences,
        pathName: 'preferences',
        icon: 'material-symbols:tune',
        active: true,
      },
    ],
  },
  {
    id: 'work',
    icon: 'material-symbols:work-outline-rounded',
    items: [
      {
        name: 'Organisations',
        path: paths.organizations,
        pathName: 'organizations',
        icon: 'material-symbols:corporate-fare-outline',
        active: true,
      },
      {
        name: 'Projets',
        path: paths.projects,
        pathName: 'projects',
        icon: 'material-symbols:folder-special-outline-rounded',
        active: true,
      },
      {
        name: 'Rapports',
        path: paths.reports,
        pathName: 'reports',
        icon: 'material-symbols:bar-chart-rounded',
        active: true,
      },
    ],
  },
  {
    id: 'administration',
    icon: 'material-symbols:admin-panel-settings-outline-rounded',
    items: [
      {
        name: 'Administration',
        path: paths.admin,
        pathName: 'admin',
        icon: 'material-symbols:admin-panel-settings-outline-rounded',
        active: true,
      },
    ],
  },
  ...(isDev ? [demoGroup] : []),
];

export default sitemap;
