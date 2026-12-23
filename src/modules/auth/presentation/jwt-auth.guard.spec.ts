import { type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  ACCESS_TOKEN_AUDIENCE,
  ACCESS_TOKEN_ISSUER,
} from '../infrastructure/access-token-payload.js';
import type { AuthenticatedRequest } from './current-user.decorator.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

const SECRET = 'unit-test-secret-unit-test-secret-0123';
const ISSUER = { issuer: ACCESS_TOKEN_ISSUER, audience: ACCESS_TOKEN_AUDIENCE };
const USER_ID = '6f1c1a52-9a3e-4b8e-9d55-2f3b2c1d0e9a';
const jwt = new JwtService({
  secret: SECRET,
  signOptions: ISSUER,
  verifyOptions: { algorithms: ['HS256'], ...ISSUER },
});

function contextFor(
  authorization: string | undefined,
  isPublic = false,
): { context: ExecutionContext; request: AuthenticatedRequest } {
  const request = { headers: { authorization } } as AuthenticatedRequest;
  const handler = (): void => undefined;
  if (isPublic) Reflect.defineMetadata(IS_PUBLIC_KEY, true, handler);
  const context = {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('JwtAuthGuard', () => {
  const guard = new JwtAuthGuard(jwt, new Reflector());

  it('lets public routes through without a token', async () => {
    await expect(
      guard.canActivate(contextFor(undefined, true).context),
    ).resolves.toBe(true);
  });

  it('accepts a valid token and exposes only id and role', async () => {
    const token = await jwt.signAsync({ sub: USER_ID, role: 'admin' });
    const { context, request } = contextFor(`Bearer ${token}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({ id: USER_ID, role: 'admin' });
  });

  it.each([
    ['no header', undefined],
    ['another scheme', 'Basic abc'],
    ['an empty bearer', 'Bearer '],
    ['garbage', 'Bearer not-a-jwt'],
  ])('rejects %s', async (_label, header) => {
    await expect(
      guard.canActivate(contextFor(header).context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await new JwtService({
      secret: 'attacker-secret-attacker-secret-0123',
      signOptions: ISSUER,
    }).signAsync({ sub: USER_ID, role: 'admin' });

    await expect(
      guard.canActivate(contextFor(`Bearer ${forged}`).context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unsigned ("alg: none") token', async () => {
    const encode = (part: object): string =>
      Buffer.from(JSON.stringify(part)).toString('base64url');
    const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: USER_ID, role: 'admin' })}.`;

    await expect(
      guard.canActivate(contextFor(`Bearer ${unsigned}`).context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync(
      { sub: USER_ID, role: 'client' },
      { expiresIn: -10 },
    );

    await expect(
      guard.canActivate(contextFor(`Bearer ${expired}`).context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a validly signed token with an unknown role', async () => {
    const token = await jwt.signAsync({ sub: USER_ID, role: 'superuser' });

    await expect(
      guard.canActivate(contextFor(`Bearer ${token}`).context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
