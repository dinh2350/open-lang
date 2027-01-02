import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import type { BackendEnv } from '../config/env.schema.js';
import { RefreshTokensModule } from '../refresh-tokens/refresh-tokens.module.js';
import { UsersModule } from '../users/users.module.js';
import { AuthTokenService } from './auth-token.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthenticationGuard } from './guards/authentication.guard.js';
import { SocialCookies } from './social/social-cookies.js';
import { SocialProvidersService } from './social/social-providers.service.js';
import { SocialSignInController } from './social/social-sign-in.controller.js';
import { SocialSignInService } from './social/social-sign-in.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<BackendEnv, true>) => ({
        secret: config.getOrThrow('JWT_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256', expiresIn: '15m' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    UsersModule,
    RefreshTokensModule,
  ],
  controllers: [AuthController, SocialSignInController],
  providers: [
    AuthService,
    AuthTokenService,
    SocialCookies,
    SocialProvidersService,
    SocialSignInService,
    // Every route needs a signed-in User unless it is marked @Public().
    { provide: APP_GUARD, useClass: AuthenticationGuard },
  ],
})
export class AuthModule {}
