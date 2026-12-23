import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { EnvironmentVariables } from '../../config/env.validation.js';
import { UsersRepository } from '../users/application/users.repository.js';
import { UsersModule } from '../users/users.module.js';
import { AuthService } from './application/auth.service.js';
import {
  AccessTokenIssuer,
  Clock,
  PasswordHasher,
  RefreshTokenRepository,
  TokenGenerator,
} from './application/ports.js';
import { Argon2PasswordHasher } from './infrastructure/argon2-password.hasher.js';
import {
  ACCESS_TOKEN_AUDIENCE,
  ACCESS_TOKEN_ISSUER,
} from './infrastructure/access-token-payload.js';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  JwtAccessTokenIssuer,
} from './infrastructure/jwt-access-token.issuer.js';
import { PrismaRefreshTokenRepository } from './infrastructure/prisma-refresh-token.repository.js';
import {
  CryptoTokenGenerator,
  SystemClock,
} from './infrastructure/system.adapters.js';
import { AuthController } from './presentation/auth.controller.js';
import { JwtAuthGuard } from './presentation/jwt-auth.guard.js';

@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: ACCESS_TOKEN_TTL_SECONDS,
          issuer: ACCESS_TOKEN_ISSUER,
          audience: ACCESS_TOKEN_AUDIENCE,
        },
        // Reject other algorithms (e.g. "none") and tokens issued for any
        // other purpose.
        verifyOptions: {
          algorithms: ['HS256'],
          issuer: ACCESS_TOKEN_ISSUER,
          audience: ACCESS_TOKEN_AUDIENCE,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    { provide: AccessTokenIssuer, useClass: JwtAccessTokenIssuer },
    { provide: RefreshTokenRepository, useClass: PrismaRefreshTokenRepository },
    { provide: Clock, useClass: SystemClock },
    { provide: TokenGenerator, useClass: CryptoTokenGenerator },
    {
      provide: AuthService,
      inject: [
        UsersRepository,
        RefreshTokenRepository,
        PasswordHasher,
        AccessTokenIssuer,
        Clock,
        TokenGenerator,
      ],
      useFactory: (...deps: ConstructorParameters<typeof AuthService>) =>
        new AuthService(...deps),
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
