import { Module } from '@nestjs/common';
import { UsersRepository } from './application/users.repository.js';
import { PrismaUsersRepository } from './infrastructure/prisma-users.repository.js';

@Module({
  providers: [{ provide: UsersRepository, useClass: PrismaUsersRepository }],
  exports: [UsersRepository],
})
export class UsersModule {}
