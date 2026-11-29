import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import {
  AuthenticationModule,
  type Duration,
} from "@nestjs/authentication";
import { AuthorizationModule } from "@nestjs/authorization";
import { JwtAuth } from "./providers/jwt-auth.provider";
import { SessionAuth } from "./providers/session-auth.provider";
import { AuthUsersRepository } from "./repositories/auth-users.repository";
import { PrismaSessionStore } from "./sessions/prisma-session.store";
import { PrismaRefreshTokenStore } from "./tokens/prisma-refresh-token.store";
import { TenantMembershipGuard } from "./guards/tenant-membership.guard";
import { AuthController } from "./auth.controller";
import { AuthPagesController } from "./pages/auth-pages.controller";
import { AuthPagesService } from "./pages/auth-pages.service";
import { CredentialsService } from "./credentials.service";
import { LoginThrottleService } from "./login-throttle.service";

/**
 * 认证（@nestjs/authentication）+ 授权（@nestjs/authorization）官方模块。
 *
 * Bearer JWT 凭证 provider + 全局 guard（除 @Public() 路由）。
 * health 与 sign-in 用 @Public() 豁免；其余路由需要登录。
 *
 * refreshToken: 开启短期 access token + 单次使用的 refresh token（轮换 + 族撤销）。
 * 客户端用 `/auth/refresh` 静默续期，`/auth/sign-out` 主动撤销。
 *
 * 生产上线前按官网文档补齐（见 docs/guides/pitfalls.md #16 与 README TODO）：
 *   1. 注册实际用到的 store（sessions / refreshTokens / mfa / magicLinks / oidcStates / emailTokens）
 *      到同一个 PostgreSQL（写 Prisma store，跑官方 contract tests）
 *   2. Google OIDC：oidc.providers 加 google() + 环境变量 GOOGLE_CLIENT_ID/SECRET
 *   3. TOTP 2FA / magic link / 密码重置：按官网对应章节配置
 *   4. 微信扫码：oidc.providers 自定义 provider（微信非标准 OIDC，需自己实现）
 *   5. 多平台共享用户库时，每个应用的 mfa / accessToken 配置必须一致
 */
@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>("auth.jwtSecret"),
          issuer: config.getOrThrow<string>("auth.issuer"),
          audience: config.getOrThrow<string>("auth.audience"),
          ttl: config.getOrThrow<string>("auth.ttl") as Duration,
        },
        refreshToken: {
          ttl: config.getOrThrow<string>("auth.refreshTtl") as Duration,
          absoluteTtl: config.getOrThrow<string>(
            "auth.refreshAbsoluteTtl",
          ) as Duration,
        },
        session: {
          absoluteTtl: config.getOrThrow<string>("auth.sessionAbsoluteTtl") as Duration,
          idleTtl: config.getOrThrow<string>("auth.sessionIdleTtl") as Duration,
          touchInterval: config.getOrThrow<string>("auth.sessionTouchInterval") as Duration,
          cookie: {
            ...(config.getOrThrow<string>("auth.cookieDomain")
              ? { domain: config.getOrThrow<string>("auth.cookieDomain") }
              : {}),
            secure: config.getOrThrow<boolean>("auth.cookieSecure"),
            sameSite: "lax",
            path: "/",
          },
          trustedOrigins: config.getOrThrow<string[]>("auth.trustedOrigins"),
        },
        allowInMemoryStorage: true, // 会话走 Prisma；其余 store 仍是内存实现，生产按需补齐
      }),
    }),
    AuthorizationModule.forRoot(),
  ],
  controllers: [AuthController, AuthPagesController],
  // PasswordHasher 由 AuthenticationModule 导出，复用它的实例（不要在此重复注册）
  providers: [
    AuthUsersRepository,
    PrismaSessionStore,
    PrismaRefreshTokenStore,
    JwtAuth,
    SessionAuth,
    TenantMembershipGuard,
    CredentialsService,
    AuthPagesService,
    LoginThrottleService,
  ],
  exports: [AuthUsersRepository, TenantMembershipGuard, CredentialsService],
})
export class AuthModule {}
