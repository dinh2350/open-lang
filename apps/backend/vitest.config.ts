import { configDefaults, defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'backend',
    include: ['test/**/*.spec.ts'],
    // The live tier needs Provider API keys; `pnpm test:live` runs it.
    exclude: [...configDefaults.exclude, 'test/live/**'],
    // A real Postgres from Testcontainers: needs Docker.
    globalSetup: ['test/database/global-setup.ts'],
    // Some tests hash many passwords, which takes GitHub's small machines more
    // than the 5 seconds a test has by default.
    testTimeout: 20_000,
    setupFiles: ['test/database/setup.ts'],
  },
});
