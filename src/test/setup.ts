import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Les suites UI sont lourdes en parallèle (jsdom + MUI) : on laisse plus de marge
// aux requêtes asynchrones et aux tests qui enchaînent plusieurs interactions.
configure({ asyncUtilTimeout: 5000 });
afterEach(() => {
  cleanup();
});
