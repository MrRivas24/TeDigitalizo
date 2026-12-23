import type {
  NewUser,
  UsersRepository,
} from '../../users/application/users.repository.js';
import { EmailAlreadyRegisteredError } from '../../users/domain/errors.js';
import type { User, UserWithCredentials } from '../../users/domain/user.js';
import {
  AccountUnavailableError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
} from '../domain/errors.js';
import { AuthService, SESSION_TTL_MS } from './auth.service.js';
import type {
  AccessTokenIssuer,
  Clock,
  NewRefreshToken,
  PasswordHasher,
  RefreshTokenRepository,
  StoredRefreshToken,
  TokenGenerator,
} from './ports.js';

// In-memory fakes: the service is tested without framework or database.

class FakeUsers implements UsersRepository {
  readonly records = new Map<string, UserWithCredentials>();
  private seq = 0;

  findById(id: string): Promise<User | null> {
    return Promise.resolve(
      [...this.records.values()].find((u) => u.id === id) ?? null,
    );
  }

  findByEmailWithCredentials(email: string) {
    return Promise.resolve(this.records.get(email) ?? null);
  }

  create(user: NewUser): Promise<User> {
    if (this.records.has(user.email)) {
      return Promise.reject(new EmailAlreadyRegisteredError());
    }
    const record: UserWithCredentials = {
      ...user,
      id: `user-${++this.seq}`,
      active: true,
      createdAt: new Date(0),
    };
    this.records.set(user.email, record);
    return Promise.resolve(record);
  }
}

class FakeRefreshTokens implements RefreshTokenRepository {
  readonly records: (StoredRefreshToken & { tokenHash: string })[] = [];

  create(token: NewRefreshToken): Promise<void> {
    this.records.push({
      ...token,
      id: `rt-${this.records.length + 1}`,
      revokedAt: null,
    });
    return Promise.resolve();
  }

  findByHash(tokenHash: string) {
    return Promise.resolve(
      this.records.find((r) => r.tokenHash === tokenHash) ?? null,
    );
  }

  async rotate(
    currentId: string,
    next: NewRefreshToken,
    at: Date,
  ): Promise<boolean> {
    const record = this.records.find((r) => r.id === currentId && !r.revokedAt);
    if (!record) return false;
    record.revokedAt = at;
    await this.create(next);
    return true;
  }

  revokeFamily(familyId: string, at: Date): Promise<void> {
    for (const r of this.records) {
      if (r.familyId === familyId && !r.revokedAt) r.revokedAt = at;
    }
    return Promise.resolve();
  }
}

const hasher: PasswordHasher = {
  hash: (password) => Promise.resolve(`hashed:${password}`),
  verify: (hash, password) => Promise.resolve(hash === `hashed:${password}`),
};

const accessTokens: AccessTokenIssuer = {
  issue: (user) =>
    Promise.resolve({ token: `access:${user.id}`, expiresInSeconds: 900 }),
};

class FakeClock implements Clock {
  current = new Date('2026-01-01T00:00:00Z');
  now(): Date {
    return new Date(this.current);
  }
}

class FakeTokens implements TokenGenerator {
  private seq = 0;
  refreshToken(): string {
    return `token-${++this.seq}`;
  }
  familyId(): string {
    return `family-${++this.seq}`;
  }
  hash(token: string): string {
    return `sha:${token}`;
  }
}

const PASSWORD = 'correct horse battery';

describe('AuthService', () => {
  let users: FakeUsers;
  let refreshTokens: FakeRefreshTokens;
  let clock: FakeClock;
  let service: AuthService;

  beforeEach(() => {
    users = new FakeUsers();
    refreshTokens = new FakeRefreshTokens();
    clock = new FakeClock();
    service = new AuthService(
      users,
      refreshTokens,
      hasher,
      accessTokens,
      clock,
      new FakeTokens(),
    );
  });

  const registerAna = () =>
    service.register({
      email: '  Ana@Example.COM ',
      password: PASSWORD,
      name: '  Ana  ',
    });

  describe('register', () => {
    it('creates a client with a normalized email and a hashed password', async () => {
      const user = await registerAna();

      expect(user).toMatchObject({
        email: 'ana@example.com',
        name: 'Ana',
        role: 'client',
      });
      expect(users.records.get('ana@example.com')?.passwordHash).toBe(
        `hashed:${PASSWORD}`,
      );
    });

    it('rejects an email that is already registered, in any letter case', async () => {
      await registerAna();

      await expect(
        service.register({
          email: 'ANA@example.com',
          password: PASSWORD,
          name: 'Other',
        }),
      ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
    });
  });

  describe('login', () => {
    it('returns an access token and a stored, hashed refresh token', async () => {
      const user = await registerAna();

      const tokens = await service.login('ANA@example.com', PASSWORD);

      expect(tokens).toMatchObject({
        accessToken: `access:${user.id}`,
        tokenType: 'Bearer',
        expiresIn: 900,
      });
      const [stored] = refreshTokens.records;
      expect(stored?.tokenHash).toBe(`sha:${tokens.refreshToken}`);
      expect(stored?.expiresAt.getTime()).toBe(
        clock.now().getTime() + SESSION_TTL_MS,
      );
    });

    it('rejects a wrong password', async () => {
      await registerAna();

      await expect(
        service.login('ana@example.com', 'wrong password!'),
      ).rejects.toBeInstanceOf(InvalidCredentialsError);
    });

    it('rejects an unknown email with the same error, after a dummy hash check', async () => {
      const verify = vi.spyOn(hasher, 'verify');

      await expect(
        service.login('nobody@example.com', PASSWORD),
      ).rejects.toBeInstanceOf(InvalidCredentialsError);
      expect(verify).toHaveBeenCalledTimes(1);
    });

    it('rejects a disabled account even with the right password', async () => {
      await registerAna();
      users.records.get('ana@example.com')!.active = false;

      await expect(
        service.login('ana@example.com', PASSWORD),
      ).rejects.toBeInstanceOf(InvalidCredentialsError);
    });
  });

  describe('refresh', () => {
    it('rotates the token: new pair issued, old token revoked', async () => {
      await registerAna();
      const first = await service.login('ana@example.com', PASSWORD);

      const second = await service.refresh(first.refreshToken);

      expect(second.refreshToken).not.toBe(first.refreshToken);
      expect(refreshTokens.records[0]?.revokedAt).not.toBeNull();
      expect(refreshTokens.records[1]?.familyId).toBe(
        refreshTokens.records[0]?.familyId,
      );
    });

    it('treats reuse of a rotated token as theft and revokes the whole session', async () => {
      await registerAna();
      const first = await service.login('ana@example.com', PASSWORD);
      const second = await service.refresh(first.refreshToken);

      await expect(service.refresh(first.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
      // The legitimate-looking latest token is revoked too.
      await expect(service.refresh(second.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it('keeps other sessions alive when one is revoked', async () => {
      const user = await registerAna();
      const laptop = await service.login('ana@example.com', PASSWORD);
      const phone = await service.login('ana@example.com', PASSWORD);
      await service.logout(user.id, laptop.refreshToken);

      await expect(service.refresh(phone.refreshToken)).resolves.toBeDefined();
    });

    it('rejects an unknown token', async () => {
      await expect(service.refresh('made-up')).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it('does not extend the session on rotation (absolute expiry)', async () => {
      await registerAna();
      const first = await service.login('ana@example.com', PASSWORD);
      clock.current = new Date(clock.current.getTime() + SESSION_TTL_MS - 1000);
      const second = await service.refresh(first.refreshToken);
      clock.current = new Date(clock.current.getTime() + 1000);

      await expect(service.refresh(second.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it('rejects an expired token', async () => {
      await registerAna();
      const tokens = await service.login('ana@example.com', PASSWORD);
      clock.current = new Date(clock.current.getTime() + SESSION_TTL_MS);

      await expect(service.refresh(tokens.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it('rejects and revokes the session of a user disabled after login', async () => {
      await registerAna();
      const tokens = await service.login('ana@example.com', PASSWORD);
      users.records.get('ana@example.com')!.active = false;

      await expect(service.refresh(tokens.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
      expect(refreshTokens.records.every((r) => r.revokedAt)).toBe(true);
    });
  });

  describe('logout', () => {
    it('revokes the session so its refresh token stops working', async () => {
      const user = await registerAna();
      const tokens = await service.login('ana@example.com', PASSWORD);

      await service.logout(user.id, tokens.refreshToken);

      await expect(service.refresh(tokens.refreshToken)).rejects.toBeInstanceOf(
        InvalidRefreshTokenError,
      );
    });

    it("ignores another user's token", async () => {
      await registerAna();
      const tokens = await service.login('ana@example.com', PASSWORD);

      await service.logout('someone-else', tokens.refreshToken);

      await expect(service.refresh(tokens.refreshToken)).resolves.toBeDefined();
    });

    it('ignores an unknown token', async () => {
      await expect(
        service.logout('any-user', 'made-up'),
      ).resolves.toBeUndefined();
    });
  });

  describe('getProfile', () => {
    it('returns the active user', async () => {
      const user = await registerAna();

      await expect(service.getProfile(user.id)).resolves.toMatchObject({
        email: 'ana@example.com',
      });
    });

    it('rejects an account that no longer exists', async () => {
      await expect(service.getProfile('missing')).rejects.toBeInstanceOf(
        AccountUnavailableError,
      );
    });

    it('rejects a disabled account', async () => {
      const user = await registerAna();
      users.records.get('ana@example.com')!.active = false;

      await expect(service.getProfile(user.id)).rejects.toBeInstanceOf(
        AccountUnavailableError,
      );
    });
  });
});
