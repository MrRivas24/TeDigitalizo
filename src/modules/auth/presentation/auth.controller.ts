import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseFilters,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { User } from '../../users/domain/user.js';
import { AuthService } from '../application/auth.service.js';
import type { AuthenticatedUser } from '../domain/authenticated-user.js';
import { AuthExceptionFilter } from './auth-exception.filter.js';
import { CurrentUser } from './current-user.decorator.js';
import {
  AuthTokensResponse,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  UserResponse,
} from './dto/auth.dto.js';
import { Public } from './public.decorator.js';

/** Stricter limit for endpoints that are targets of brute force and spam. */
const SENSITIVE = { default: { limit: 5, ttl: 60_000 } };

@ApiTags('auth')
@ApiTooManyRequestsResponse({ description: 'Too many attempts, try later' })
@UseFilters(AuthExceptionFilter)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(SENSITIVE)
  @Post('register')
  @ApiCreatedResponse({
    type: UserResponse,
    description: 'Client account created',
  })
  @ApiConflictResponse({ description: 'Email already registered' })
  async register(@Body() dto: RegisterDto): Promise<UserResponse> {
    return toResponse(await this.auth.register(dto));
  }

  @Public()
  @Throttle(SENSITIVE)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthTokensResponse })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  login(@Body() dto: LoginDto): Promise<AuthTokensResponse> {
    return this.auth.login(dto.email, dto.password);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: AuthTokensResponse,
    description: 'New token pair; the old refresh token stops working',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid, expired or reused refresh token',
  })
  refresh(@Body() dto: RefreshTokenDto): Promise<AuthTokensResponse> {
    return this.auth.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'Session closed. Requires a valid access token: refresh first if it expired.',
  })
  @ApiUnauthorizedResponse()
  logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RefreshTokenDto,
  ): Promise<void> {
    return this.auth.logout(user.id, dto.refreshToken);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOkResponse({ type: UserResponse })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid token, or account no longer available',
  })
  async me(@CurrentUser() current: AuthenticatedUser): Promise<UserResponse> {
    return toResponse(await this.auth.getProfile(current.id));
  }
}

function toResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
  };
}
