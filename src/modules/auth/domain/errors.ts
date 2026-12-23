/** Wrong email or password, or a disabled account. Deliberately generic. */
export class InvalidCredentialsError extends Error {
  constructor() {
    super('Invalid email or password');
    this.name = 'InvalidCredentialsError';
  }
}

/** Unknown, expired, revoked or reused refresh token. */
export class InvalidRefreshTokenError extends Error {
  constructor() {
    super('Invalid or expired refresh token');
    this.name = 'InvalidRefreshTokenError';
  }
}

/** A valid access token whose account no longer exists or was disabled. */
export class AccountUnavailableError extends Error {
  constructor() {
    super('Account unavailable, sign in again');
    this.name = 'AccountUnavailableError';
  }
}
