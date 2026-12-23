import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { isUUID } from 'class-validator';
import { ROLES } from '../../users/domain/user.js';
import type { AccessTokenPayload } from '../infrastructure/access-token-payload.js';
import type { AuthenticatedRequest } from './current-user.decorator.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

/**
 * Global guard: every route requires a valid Bearer access token unless it is
 * marked with @Public().
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException();
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      throw new UnauthorizedException();
    }
    if (!isUUID(payload.sub) || !ROLES.includes(payload.role)) {
      throw new UnauthorizedException();
    }

    request.user = { id: payload.sub, role: payload.role };
    return true;
  }
}

function extractBearerToken(header: string | undefined): string | undefined {
  // The scheme is case-insensitive (RFC 7235).
  return header ? /^Bearer\s+(\S+)$/i.exec(header)?.[1] : undefined;
}
