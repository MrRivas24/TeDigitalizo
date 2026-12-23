import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Clock, TokenGenerator } from '../application/ports.js';

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

@Injectable()
export class CryptoTokenGenerator extends TokenGenerator {
  refreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  familyId(): string {
    return randomUUID();
  }

  /** SHA-256 is enough: tokens are 256 random bits, not guessable passwords. */
  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
