import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service.js';
import { createApp, resetDatabase } from './support/app.js';

// Register and login allow 5 requests per minute per IP and route, counted per
// app instance. Each describe block builds its own app and stays under that
// limit: add a new block rather than more requests to a full one.

const PASSWORD = 'a long and unique passphrase';

interface Tokens {
  accessToken: string;
  refreshToken: string;
}

function useApp(): {
  http: () => ReturnType<typeof request>;
  app: () => NestExpressApplication;
} {
  let app: NestExpressApplication;
  beforeAll(async () => {
    app = await createApp();
  });
  afterAll(async () => {
    await app.close();
  });
  return { http: () => request(app.getHttpServer()), app: () => app };
}

async function signUpAndLogin(
  http: () => ReturnType<typeof request>,
  email: string,
): Promise<Tokens> {
  await http()
    .post('/auth/register')
    .send({ email, password: PASSWORD, name: 'Test User' })
    .expect(201);
  const login = await http()
    .post('/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return login.body as Tokens;
}

describe('Auth (e2e)', () => {
  beforeAll(async () => {
    const app = await createApp();
    await resetDatabase(app);
    await app.close();
  });

  describe('sign-up', () => {
    const { http, app } = useApp();

    it('registers a client, stores an argon2id hash and never returns it', async () => {
      const response = await http()
        .post('/auth/register')
        .send({ email: ' Ana@Example.com ', password: PASSWORD, name: 'Ana' })
        .expect(201);

      expect(response.body).toEqual({
        id: expect.any(String),
        email: 'ana@example.com',
        name: 'Ana',
        role: 'client',
        createdAt: expect.any(String),
      });
      const stored = await app()
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { email: 'ana@example.com' } });
      expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('rejects a duplicate email with 409', async () => {
      await http()
        .post('/auth/register')
        .send({ email: 'ANA@example.com', password: PASSWORD, name: 'Ana 2' })
        .expect(409);
    });

    it('rejects invalid input with 400', async () => {
      await http()
        .post('/auth/register')
        .send({ email: 'not-an-email', password: 'short', name: '' })
        .expect(400);
    });

    it('refuses a role sent by the client (no self-promotion)', async () => {
      await http()
        .post('/auth/register')
        .send({
          email: 'eve@example.com',
          password: PASSWORD,
          name: 'Eve',
          role: 'admin',
        })
        .expect(400);
    });
  });

  describe('login', () => {
    const { http, app } = useApp();

    it('answers a wrong password and an unknown email identically', async () => {
      const wrongPassword = await http()
        .post('/auth/login')
        .send({ email: 'ana@example.com', password: 'not the password' })
        .expect(401);
      const unknownEmail = await http()
        .post('/auth/login')
        .send({ email: 'nobody@example.com', password: PASSWORD })
        .expect(401);

      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });

    it('returns a token pair and stores only the refresh token hash', async () => {
      const login = await http()
        .post('/auth/login')
        .send({ email: 'ana@example.com', password: PASSWORD })
        .expect(200);
      const { refreshToken } = login.body as Tokens;

      expect(login.body).toMatchObject({ tokenType: 'Bearer', expiresIn: 900 });
      await expect(
        app()
          .get(PrismaService)
          .refreshToken.count({ where: { tokenHash: refreshToken } }),
      ).resolves.toBe(0);
    });
  });

  describe('session', () => {
    const { http, app } = useApp();

    it('reads the profile with the access token', async () => {
      const { accessToken } = await signUpAndLogin(http, 'profile@example.com');

      const me = await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect(me.body).toMatchObject({
        email: 'profile@example.com',
        role: 'client',
      });
    });

    it('rotates the refresh token and revokes the session on reuse', async () => {
      const first = await signUpAndLogin(http, 'rotate@example.com');

      const refreshed = await http()
        .post('/auth/refresh')
        .send({ refreshToken: first.refreshToken })
        .expect(200);
      const second = refreshed.body as Tokens;

      await http()
        .post('/auth/refresh')
        .send({ refreshToken: first.refreshToken })
        .expect(401);
      await http()
        .post('/auth/refresh')
        .send({ refreshToken: second.refreshToken })
        .expect(401);
    });

    it('lets only one of two concurrent refreshes with the same token win', async () => {
      const { refreshToken } = await signUpAndLogin(http, 'race@example.com');

      const responses = await Promise.all([
        http().post('/auth/refresh').send({ refreshToken }),
        http().post('/auth/refresh').send({ refreshToken }),
      ]);

      expect(responses.map((r) => r.status).sort((a, b) => a - b)).toEqual([
        200, 401,
      ]);
      // The loser was treated as reuse, so the whole session is revoked.
      const winner = responses.find((r) => r.status === 200)!.body as Tokens;
      await http()
        .post('/auth/refresh')
        .send({ refreshToken: winner.refreshToken })
        .expect(401);
    });

    it('logs out so the refresh token stops working', async () => {
      const session = await signUpAndLogin(http, 'logout@example.com');

      await http()
        .post('/auth/logout')
        .set('Authorization', `Bearer ${session.accessToken}`)
        .send({ refreshToken: session.refreshToken })
        .expect(204);
      await http()
        .post('/auth/refresh')
        .send({ refreshToken: session.refreshToken })
        .expect(401);
    });

    it('answers 401 when the account no longer exists', async () => {
      const { accessToken } = await signUpAndLogin(http, 'gone@example.com');
      await app()
        .get(PrismaService)
        .user.delete({ where: { email: 'gone@example.com' } });

      await http()
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
    });

    it('protects private routes', async () => {
      await http().get('/auth/me').expect(401);
      await http()
        .get('/auth/me')
        .set('Authorization', 'Bearer not-a-token')
        .expect(401);
      await http().post('/auth/logout').send({ refreshToken: 'x' }).expect(401);
    });
  });

  describe('rate limiting', () => {
    const { http } = useApp();

    it('blocks the sixth login attempt within a minute with 429', async () => {
      const attempt = () =>
        http()
          .post('/auth/login')
          .send({ email: 'target@example.com', password: 'guess' });

      for (let i = 0; i < 5; i++) {
        await attempt().expect(401);
      }
      await attempt().expect(429);
    });

    it('blocks the sixth registration within a minute with 429', async () => {
      const attempt = () =>
        http()
          .post('/auth/register')
          .send({ email: 'bad', password: 'x', name: '' });

      for (let i = 0; i < 5; i++) {
        await attempt().expect(400);
      }
      await attempt().expect(429);
    });

    it('limits unauthenticated floods on private routes too', async () => {
      for (let i = 0; i < 100; i++) {
        await http().get('/auth/me').expect(401);
      }
      await http().get('/auth/me').expect(429);
    });
  });
});
