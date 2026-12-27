// Elemental integration tests: *.int.test.ts files that start a throwaway
// Postgres through scripts/elemental/harness.ts (Docker, or local Postgres
// binaries). Kept out of the default `pnpm test` run (jest.config.js ignores
// them) so the sharded CI test jobs never need a database.
//
//   pnpm test:elemental:integration
//   pnpm test:elemental:integration supabase/tests/elemental/core
const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  testEnvironment: 'node',
  testMatch: ['**/*.int.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.worktrees/', '<rootDir>/.claude/worktrees/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/worktrees/'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  clearMocks: true,
  // Each test file starts its own server, and most of a file's time is that
  // server booting, not the tests. Four at a time matches CI's four CPUs.
  maxWorkers: 4,
  testTimeout: 120000,
});
