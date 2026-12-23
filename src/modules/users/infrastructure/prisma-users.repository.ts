import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import type { User as UserRecord } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service.js';
import {
  type NewUser,
  UsersRepository,
} from '../application/users.repository.js';
import { EmailAlreadyRegisteredError } from '../domain/errors.js';
import type { User, UserWithCredentials } from '../domain/user.js';

@Injectable()
export class PrismaUsersRepository extends UsersRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findById(id: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { id } });
    return record ? toUser(record) : null;
  }

  async findByEmailWithCredentials(
    email: string,
  ): Promise<UserWithCredentials | null> {
    const record = await this.prisma.user.findUnique({ where: { email } });
    return record
      ? { ...toUser(record), passwordHash: record.passwordHash }
      : null;
  }

  async create(user: NewUser): Promise<User> {
    try {
      return toUser(await this.prisma.user.create({ data: user }));
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }
}

function toUser(record: UserRecord): User {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    active: record.active,
    createdAt: record.createdAt,
  };
}
