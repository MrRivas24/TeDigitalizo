import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { NodeEnv } from '../../src/config/env.validation.js';
import { PrismaService } from '../../src/infrastructure/prisma/prisma.service.js';

// End-to-end tests need a running PostgreSQL reachable through DATABASE_URL
// (docker compose up -d locally, a service container in CI).

/**
 * Builds the real application. Each instance has its own in-memory rate-limit
 * counters, so suites that log in often create a fresh app.
 */
export async function createApp(
  nodeEnv: NodeEnv = NodeEnv.Test,
): Promise<NestExpressApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app, nodeEnv);
  await app.init();
  return app;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Empties the auth tables. Refuses to run outside the test environment or
 * against a non-local database, so a misconfigured DATABASE_URL can never
 * wipe a deployed database.
 */
export async function resetDatabase(
  app: NestExpressApplication,
): Promise<void> {
  if (process.env['NODE_ENV'] !== NodeEnv.Test) {
    throw new Error('resetDatabase only runs with NODE_ENV=test');
  }
  const host = new URL(process.env['DATABASE_URL'] ?? '').hostname;
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error('resetDatabase only runs against a local database');
  }
  const prisma = app.get(PrismaService);
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}
