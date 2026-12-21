import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['tests/globalSetup.ts'],
    setupFiles: ['tests/setupEnv.ts'],
    include: ['tests/**/*.test.ts'],
    // All suites share one real PostgreSQL database; each test creates its own company so data is isolated,
    // but we run files serially to keep timing-sensitive concurrency tests deterministic.
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
