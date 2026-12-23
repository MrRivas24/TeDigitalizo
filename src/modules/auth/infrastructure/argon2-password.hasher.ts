import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { PasswordHasher } from '../application/ports.js';

/**
 * argon2id with OWASP's minimum recommended parameters (19 MiB, 2 passes,
 * 1 thread). Lighter than the library defaults (64 MiB, 4 threads) so a small
 * instance cannot be exhausted by concurrent logins. Parameters are stored in
 * each hash, so they can be raised later without breaking existing hashes.
 */
const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class Argon2PasswordHasher extends PasswordHasher {
  hash(password: string): Promise<string> {
    return argon2.hash(password, OPTIONS);
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}
