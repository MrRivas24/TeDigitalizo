import { defineConfig } from 'vitest/config';

// Standalone on purpose: mergeConfig concatenates arrays, so merging with the
// unit config would also run the unit tests here.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    setupFiles: ['reflect-metadata'],
    include: ['test/**/*.e2e-spec.ts'],
    // Suites share one database: run files one at a time.
    fileParallelism: false,
  },
});
