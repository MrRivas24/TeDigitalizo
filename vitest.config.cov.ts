import { defineConfig, mergeConfig } from 'vitest/config';
import unitConfig from './vitest.config.js';

// Coverage runs unit and end-to-end tests together: infrastructure code
// (controllers, database client, app setup) is exercised by the e2e suite.
export default mergeConfig(
  unitConfig,
  defineConfig({
    test: {
      // mergeConfig concatenates arrays: this adds the e2e tests to the unit ones.
      include: ['test/**/*.e2e-spec.ts'],
      // E2E suites share one database: run files one at a time.
      fileParallelism: false,
    },
  }),
);
