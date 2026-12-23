import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { User } from '../../users/domain/user.js';
import {
  AccessTokenIssuer,
  type IssuedAccessToken,
} from '../application/ports.js';
import type { AccessTokenPayload } from './access-token-payload.js';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

@Injectable()
export class JwtAccessTokenIssuer extends AccessTokenIssuer {
  constructor(private readonly jwt: JwtService) {
    super();
  }

  async issue(user: User): Promise<IssuedAccessToken> {
    const payload: AccessTokenPayload = { sub: user.id, role: user.role };
    return {
      token: await this.jwt.signAsync(payload),
      expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
    };
  }
}
