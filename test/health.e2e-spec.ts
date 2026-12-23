import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { NodeEnv } from '../src/config/env.validation.js';
import { createApp } from './support/app.js';

describe('Health, docs and security headers (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp(NodeEnv.Test);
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

  it('sends security headers and hides the framework', async () => {
    const response = await request(app.getHttpServer()).get('/health');

    expect(response.headers).not.toHaveProperty('x-powered-by');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers).toHaveProperty('strict-transport-security');
    expect(response.headers).toHaveProperty('content-security-policy');
  });

  it('does not trust proxy headers outside production', () => {
    expect(app.getHttpAdapter().getInstance().get('trust proxy')).toBeFalsy();
  });

  it('GET on an unknown route returns 404', async () => {
    await request(app.getHttpServer()).get('/does-not-exist').expect(404);
  });
});

describe('API docs in production (e2e)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createApp(NodeEnv.Production);
  });

  afterAll(async () => {
    await app.close();
  });

  it('does not publish /docs or /docs-json', async () => {
    await request(app.getHttpServer()).get('/docs').expect(404);
    await request(app.getHttpServer()).get('/docs-json').expect(404);
  });

  it('trusts exactly one proxy hop (Render)', () => {
    expect(app.getHttpAdapter().getInstance().get('trust proxy')).toBe(1);
  });

  it('still serves /health', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
  });
});
