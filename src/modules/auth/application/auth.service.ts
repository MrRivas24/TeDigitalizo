import { UsersRepository } from '../../users/application/users.repository.js';
import { normalizeEmail, type User } from '../../users/domain/user.js';
import {
  AccountUnavailableError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
} from '../domain/errors.js';
import {
  AccessTokenIssuer,
  Clock,
  PasswordHasher,
  RefreshTokenRepository,
  TokenGenerator,
} from './ports.js';

/** Absolute lifetime of a login: rotation does not extend it. */
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

/**
 * Authentication use cases. Framework-free: every dependency is a port,
 * wired by the auth module.
 */
export class AuthService {
  /** Hash checked for unknown emails, so timing does not reveal them. */
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly users: UsersRepository,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly hasher: PasswordHasher,
    private readonly accessTokens: AccessTokenIssuer,
    private readonly clock: Clock,
    private readonly tokens: TokenGenerator,
  ) {
    // Computed up front so the first unknown-email login is not slower.
    this.dummyHash = hasher.hash(tokens.refreshToken());
    this.dummyHash.catch(() => undefined); // surfaced when awaited
  }

  /** Public sign-up always creates a client; staff accounts are created by admins. */
  async register(input: RegisterInput): Promise<User> {
    return this.users.create({
      email: normalizeEmail(input.email),
      name: input.name.trim(),
      passwordHash: await this.hasher.hash(input.password),
      role: 'client',
    });
  }

  async login(email: string, password: string): Promise<AuthTokens> {
    const user = await this.users.findByEmailWithCredentials(
      normalizeEmail(email),
    );

    if (!user) {
      await this.hasher.verify(await this.dummyHash, password);
      throw new InvalidCredentialsError();
    }

    const passwordMatches = await this.hasher.verify(
      user.passwordHash,
      password,
    );
    if (!passwordMatches || !user.active) {
      throw new InvalidCredentialsError();
    }

    const expiresAt = new Date(this.clock.now().getTime() + SESSION_TTL_MS);
    const refreshToken = this.tokens.refreshToken();
    await this.refreshTokens.create({
      userId: user.id,
      familyId: this.tokens.familyId(),
      tokenHash: this.tokens.hash(refreshToken),
      expiresAt,
    });
    return this.buildTokens(user, refreshToken);
  }

  /**
   * Rotates a refresh token. Presenting a token that was already rotated means
   * it was stolen or replayed: the whole family (that login) is revoked.
   */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const now = this.clock.now();
    const stored = await this.refreshTokens.findByHash(
      this.tokens.hash(refreshToken),
    );
    if (!stored || stored.expiresAt.getTime() <= now.getTime()) {
      throw new InvalidRefreshTokenError();
    }

    const user = await this.users.findById(stored.userId);
    if (!user || !user.active) {
      await this.refreshTokens.revokeFamily(stored.familyId, now);
      throw new InvalidRefreshTokenError();
    }

    const next = this.tokens.refreshToken();
    const rotated =
      stored.revokedAt === null &&
      (await this.refreshTokens.rotate(
        stored.id,
        {
          userId: stored.userId,
          familyId: stored.familyId,
          tokenHash: this.tokens.hash(next),
          expiresAt: stored.expiresAt,
        },
        now,
      ));
    if (!rotated) {
      await this.refreshTokens.revokeFamily(stored.familyId, now);
      throw new InvalidRefreshTokenError();
    }

    return this.buildTokens(user, next);
  }

  /** Ends the session the token belongs to. Idempotent: unknown tokens are ignored. */
  async logout(userId: string, refreshToken: string): Promise<void> {
    const stored = await this.refreshTokens.findByHash(
      this.tokens.hash(refreshToken),
    );
    if (stored && stored.userId === userId) {
      await this.refreshTokens.revokeFamily(stored.familyId, this.clock.now());
    }
  }

  /** Profile of the caller. A deleted or disabled account must sign in again. */
  async getProfile(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user || !user.active) {
      throw new AccountUnavailableError();
    }
    return user;
  }

  private async buildTokens(
    user: User,
    refreshToken: string,
  ): Promise<AuthTokens> {
    const access = await this.accessTokens.issue(user);
    return {
      accessToken: access.token,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: access.expiresInSeconds,
    };
  }
}
