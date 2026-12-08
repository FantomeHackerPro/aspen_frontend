import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// globals non activés dans vitest.config → cleanup RTL manuel entre les tests.
afterEach(() => {
  cleanup();
});
