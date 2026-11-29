import { Injectable } from "@nestjs/common";
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from "@nestjs/authentication";
import { AuthUsersRepository } from "../repositories/auth-users.repository";
import type { User } from "../user.types";

/**
 * 浏览器会话 Cookie 的凭证 provider。
 *
 * 与 JwtAuth 并存：管理端/客户端用 httpOnly Cookie，CLI、移动端和测试继续用 Bearer JWT。
 * `SessionService` 由基类属性注入，构造函数只列本类自己的依赖（官方要求）。
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly users: AuthUsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 0 });
  }

  protected async validate(session: SessionRecord): Promise<User | null> {
    const user = await this.users.findById(session.userId);
    return user ? { ...user, sessionId: session.id } : null;
  }
}
