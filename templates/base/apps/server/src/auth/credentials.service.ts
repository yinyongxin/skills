import { Injectable, UnauthorizedException } from "@nestjs/common";
import {
  PasswordHasher,
  RefreshTokenError,
  SessionService,
  SignInService,
  TokenService,
} from "@nestjs/authentication";
import { AuditService } from "../audit/audit.service";
import { AuthUsersRepository } from "./repositories/auth-users.repository";
import { LoginThrottleService } from "./login-throttle.service";

/**
 * 登录闭环的业务逻辑：验证邮箱密码，再签发 Bearer token 或写浏览器会话 Cookie。
 * 未知邮箱也走 PasswordHasher.verify（传 null 时校验 dummy hash），
 * 使响应时间不泄露「邮箱是否注册」。Controller 只做 DTO 校验与转发。
 *
 * 登录成功 / 失败都写审计日志（append-only）。失败只记邮箱与原因，不记密码。
 */
@Injectable()
export class CredentialsService {
  constructor(
    private readonly users: AuthUsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly sessions: SessionService,
    private readonly signInService: SignInService,
    private readonly audit: AuditService,
    private readonly throttle: LoginThrottleService,
  ) {}

  /** 校验邮箱密码 + 限流 + 失败审计；成功返回用户，失败抛 401 */
  private async verify(email: string, password: string, ip: string) {
    await this.throttle.assertAllowed(email, ip);

    const found = await this.users.findCredentials(email);
    const valid = await this.hasher.verify(password, found?.passwordHash ?? null);
    if (!valid || !found) {
      await this.throttle.recordFailure(email, ip);
      await this.audit.record({
        action: "auth.sign_in",
        resource: "session",
        actorLabel: email,
        result: "failure",
        summary: found ? "密码错误" : "邮箱不存在或已停用",
      });
      throw new UnauthorizedException("邮箱或密码不正确");
    }

    await this.throttle.recordSuccess(email, ip);
    return found.user;
  }

  private async recordSuccess(userId: string, email: string, sessionId: string) {
    await this.audit.record({
      action: "auth.sign_in",
      resource: "session",
      resourceId: sessionId,
      actorUserId: userId,
      actorLabel: email,
      result: "success",
    });
  }

  /** 非浏览器客户端：签发 access + refresh token */
  async signIn(email: string, password: string, ip: string, userAgent: string) {
    const user = await this.verify(email, password, ip);
    const session = await this.sessions.create(user.id, {
      metadata: { ip, userAgent },
    });
    const issued = await this.tokens.issue(user.id, {
      claims: { sid: session.token },
    });
    await this.recordSuccess(user.id, email, session.session.id);
    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      tokenType: "Bearer",
      expiresIn: issued.expiresIn,
    };
  }

  /**
   * 浏览器：创建会话并写 httpOnly Cookie（由 SignInService 处理会话固定攻击与跨站登录）。
   * 管理端 / 客户端通过 Cookie 共享登录态。
   */
  async signInWithCookie(
    email: string,
    password: string,
    ip: string,
    userAgent: string,
  ): Promise<void> {
    const user = await this.verify(email, password, ip);
    const issued = await this.signInService.signIn(user.id, {
      method: "password",
      metadata: { ip, userAgent },
    });
    await this.recordSuccess(user.id, email, issued.session.id);
  }

  /** 用 refresh token 换新的一对；重放 / 过期 / 已撤销统一 401 */
  async refresh(refreshToken: string) {
    try {
      const pair = await this.tokens.refresh(refreshToken);
      return {
        accessToken: pair.accessToken,
        refreshToken: pair.refreshToken,
        tokenType: "Bearer",
        expiresIn: pair.expiresIn,
      };
    } catch (error) {
      if (error instanceof RefreshTokenError) {
        throw new UnauthorizedException("登录已过期，请重新登录");
      }
      throw error;
    }
  }

  /** 退出当前设备：撤销这个 refresh token 所在的族；无效 token 也按成功处理 */
  async signOut(refreshToken: string): Promise<void> {
    await this.tokens.revoke(refreshToken);
  }

  /** 浏览器退出：删除当前会话并清 Cookie */
  async signOutCookie(): Promise<void> {
    await this.signInService.signOut();
  }
}
