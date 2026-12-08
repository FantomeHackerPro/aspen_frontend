import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import AuthProvider from 'providers/AuthProvider';
import BreakpointsProvider from 'providers/BreakpointsProvider';
import SettingsPanelProvider from 'providers/SettingsPanelProvider';
import SettingsProvider from 'providers/SettingsProvider';
import ThemeProvider from 'providers/ThemeProvider';
import router from 'routes/router';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <ThemeProvider>
        <AuthProvider>
          <BreakpointsProvider>
            <SettingsPanelProvider>
              <RouterProvider router={router} />
            </SettingsPanelProvider>
          </BreakpointsProvider>
        </AuthProvider>
      </ThemeProvider>
    </SettingsProvider>
  </StrictMode>,
);
