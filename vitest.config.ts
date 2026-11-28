import { defineConfig } from 'vitest/config';

// Tests lents (plusieurs minutes chacun sur un poste ordinaire) : hors de
// `npm test`, lances par `npm run test:complet` et toujours en CI.
const LENTS = [
  'tests/domains/interaction.test.ts',
  'tests/domains/utilization.test.ts',
  'tests/domains/verify-section.test.ts',
  'tests/solvers/uls-biaxial.test.ts',
];

export default defineConfig(({ mode }) => ({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: mode === 'complet' ? [] : LENTS,
  },
}));
