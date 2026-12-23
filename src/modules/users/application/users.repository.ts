import type { Role, User, UserWithCredentials } from '../domain/user.js';

export interface NewUser {
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
}

/** Port: persistence of users. Implemented in the infrastructure layer. */
export abstract class UsersRepository {
  abstract findById(id: string): Promise<User | null>;

  abstract findByEmailWithCredentials(
    email: string,
  ): Promise<UserWithCredentials | null>;

  /** @throws EmailAlreadyRegisteredError when the email is taken. */
  abstract create(user: NewUser): Promise<User>;
}
