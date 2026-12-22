import { defineConfig } from 'prisma/config';

// Load .env for local development when it exists. In CI and production the
// variables come from the environment itself.
try {
  process.loadEnvFile();
} catch (error) {
  // A missing .env is expected (CI, production). Anything else, such as an
  // unreadable or malformed file, must not be ignored.
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
    throw error;
  }
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'] ?? '',
  },
});
