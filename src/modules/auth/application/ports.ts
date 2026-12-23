import type { User } from '../../users/domain/user.js';

export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  /** Never throws: returns false for a malformed hash. */
  abstract verify(hash: string, password: string): Promise<boolean>;
}

export interface IssuedAccessToken {
  token: string;
  expiresInSeconds: number;
}

export abstract class AccessTokenIssuer {
  abstract issue(user: User): Promise<IssuedAccessToken>;
}

export interface StoredRefreshToken {
  id: string;
  userId: string;
  familyId: string;
  /** Absolute end of the login: kept unchanged across rotations. */
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface NewRefreshToken {
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
}

export abstract class RefreshTokenRepository {
  abstract create(token: NewRefreshToken): Promise<void>;
  abstract findByHash(tokenHash: string): Promise<StoredRefreshToken | null>;
  /**
   * Atomically revokes the active token `currentId` and stores `next`.
   * Returns false, storing nothing, if `currentId` was already revoked.
   */
  abstract rotate(
    currentId: string,
    next: NewRefreshToken,
    at: Date,
  ): Promise<boolean>;
  abstract revokeFamily(familyId: string, at: Date): Promise<void>;
}

export abstract class Clock {
  abstract now(): Date;
}

/** Generates opaque refresh tokens and the hashes stored in their place. */
export abstract class TokenGenerator {
  /** URL-safe random string with at least 256 bits of entropy. */
  abstract refreshToken(): string;
  abstract familyId(): string;
  /** Deterministic one-way hash used to look tokens up. */
  abstract hash(token: string): string;
}
