import type { Role } from '../../users/domain/user.js';

/** The authenticated caller, as resolved from a valid access token. */
export interface AuthenticatedUser {
  id: string;
  role: Role;
}
