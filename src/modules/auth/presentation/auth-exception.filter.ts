import {
  type ArgumentsHost,
  Catch,
  ConflictException,
  type ExceptionFilter,
  UnauthorizedException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { EmailAlreadyRegisteredError } from '../../users/domain/errors.js';
import {
  AccountUnavailableError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
} from '../domain/errors.js';

/** Maps auth domain errors to HTTP responses. */
@Catch(
  AccountUnavailableError,
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
)
export class AuthExceptionFilter
  extends BaseExceptionFilter
  implements ExceptionFilter
{
  override catch(error: Error, host: ArgumentsHost): void {
    const httpError =
      error instanceof EmailAlreadyRegisteredError
        ? new ConflictException(error.message)
        : new UnauthorizedException(error.message);
    super.catch(httpError, host);
  }
}
