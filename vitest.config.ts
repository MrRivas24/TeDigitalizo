import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    restoreMocks: true,
    root: './',
    setupFiles: ['reflect-metadata'],
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: [
        'src/generated/**',
        'src/**/*.spec.ts',
        'src/main.ts',
        'src/**/*.module.ts',
      ],
      // Branch coverage is not enforced globally: TypeScript decorator
      // metadata (@Injectable, @Controller...) adds branches no test can
      // reach. It is enforced on business logic, where it matters.
      thresholds: {
        lines: 80,
        functions: 80,
        statements: 80,
        'src/modules/*/{domain,application}/**': {
          lines: 80,
          functions: 80,
          branches: 80,
          statements: 80,
        },
      },
    },
  },
});
