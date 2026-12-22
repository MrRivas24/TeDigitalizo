import { Logger } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service.js';
import { DatabaseHealthIndicator } from './database.health.js';

function createIndicator(queryRaw: () => Promise<unknown>) {
  const prisma = { $queryRaw: vi.fn(queryRaw) } as unknown as PrismaService;
  return new DatabaseHealthIndicator(prisma, new HealthIndicatorService());
}

describe('DatabaseHealthIndicator', () => {
  it('reports up when the database answers', async () => {
    const indicator = createIndicator(() =>
      Promise.resolve([{ '?column?': 1 }]),
    );

    await expect(indicator.isHealthy('database')).resolves.toEqual({
      database: { status: 'up' },
    });
  });

  it('reports down without leaking the underlying error', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const failure = Object.assign(
      new Error('connect ECONNREFUSED user:secret@db:5432'),
      { code: 'ECONNREFUSED' },
    );
    const indicator = createIndicator(() => Promise.reject(failure));

    const result = await indicator.isHealthy('database');

    expect(logSpy).toHaveBeenCalledWith(
      'Database health check failed: Error (ECONNREFUSED)',
    );
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain('secret');
    logSpy.mockRestore();

    expect(result).toEqual({
      database: { status: 'down', message: 'Database unreachable' },
    });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('logs a generic summary when the failure is not an Error', async () => {
    const logSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const indicator = createIndicator(() => Promise.reject('boom'));

    await expect(indicator.isHealthy('database')).resolves.toEqual({
      database: { status: 'down', message: 'Database unreachable' },
    });
    expect(logSpy).toHaveBeenCalledWith(
      'Database health check failed: unknown error',
    );
    logSpy.mockRestore();
  });
});
