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
    // Suite complete : les tests lents depassent largement 5 s (reglage repris de section-uls).
    testTimeout: mode === 'complet' ? 300_000 : 60_000,
    include: ['tests/**/*.test.ts'],
    exclude: mode === 'complet' ? [] : LENTS,
  },
}));
