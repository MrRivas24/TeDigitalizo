import { Argon2PasswordHasher } from './argon2-password.hasher.js';

describe('Argon2PasswordHasher', () => {
  const hasher = new Argon2PasswordHasher();

  it('hashes with argon2id and the configured cost, and verifies', async () => {
    const hash = await hasher.hash('a long and unique passphrase');

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    await expect(
      hasher.verify(hash, 'a long and unique passphrase'),
    ).resolves.toBe(true);
    await expect(hasher.verify(hash, 'another passphrase')).resolves.toBe(
      false,
    );
  });

  it('returns false instead of throwing for a malformed hash', async () => {
    await expect(hasher.verify('not-a-hash', 'anything')).resolves.toBe(false);
  });
});
