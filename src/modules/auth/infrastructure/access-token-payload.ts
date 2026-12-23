import type { Role } from '../../users/domain/user.js';

/** JWT claims of an access token. Keep it minimal: no personal data. */
export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

/** Bound into every access token and required on verification, so tokens
 * signed for any other purpose are never accepted as access tokens. */
export const ACCESS_TOKEN_ISSUER = 'tedigitalizo-api';
export const ACCESS_TOKEN_AUDIENCE = 'tedigitalizo-api:access';
