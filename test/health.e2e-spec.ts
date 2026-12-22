import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

// Requires a running PostgreSQL reachable through DATABASE_URL
// (docker compose up -d locally, a service container in CI).
describe('Health and docs (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health reports the API and the database as up', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' } },
    });
  });

  it('GET /docs-json publishes the OpenAPI document with /health', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);

    expect(response.body.info.title).toBe('TeDigitalizo API');
    expect(response.body.paths).toHaveProperty('/health');
  });

  it('does not advertise the framework in response headers', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.headers).not.toHaveProperty('x-powered-by');
  });

  it('GET on an unknown route returns 404', async () => {
    await request(app.getHttpServer()).get('/does-not-exist').expect(404);
  });
});
