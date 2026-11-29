import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Eta } from "eta";
import { join } from "node:path";
import { API_PREFIX, API_ROUTES, APP_NAME } from "../../shared";

interface LoginPageData {
  email?: string;
  error?: string | null;
  returnTo: string;
}

/**
 * 服务端渲染认证页（Eta）。
 *
 * 模板与 service 同目录，构建后由 `scripts/copy-auth-templates.mjs` 复制到 dist。
 * 页面不依赖客户端 JS，登录表单直接 POST 到认证服务，凭证由服务端写 httpOnly Cookie。
 */
@Injectable()
export class AuthPagesService {
  private readonly eta: Eta;
  private readonly returnOrigins: string[];
  readonly defaultReturnTo: string;
  readonly loginPath = `${API_PREFIX}${API_ROUTES.auth}${API_ROUTES.authLogin}`;
  readonly logoutPath = `${API_PREFIX}${API_ROUTES.auth}${API_ROUTES.authLogout}`;

  constructor(config: ConfigService) {
    this.eta = new Eta({
      views: join(__dirname, "templates"),
      cache: process.env.NODE_ENV === "production",
      autoEscape: true,
    });
    this.returnOrigins = config.getOrThrow<string[]>("auth.loginReturnOrigins");
    this.defaultReturnTo = config.getOrThrow<string>("auth.loginDefaultReturnTo");
  }

  renderLogin(data: LoginPageData): string {
    return this.eta.render("login", {
      appName: APP_NAME,
      title: `登录 · ${APP_NAME}`,
      action: this.loginPath,
      email: data.email ?? "",
      error: data.error ?? null,
      returnTo: data.returnTo,
    });
  }

  /**
   * 只允许跳回白名单来源，防止开放重定向。
   * 相对路径不接受：登录页在认证域，相对路径会跳到认证服务自己的页面。
   */
  safeReturnTo(value: string | undefined): string {
    if (!value) return this.defaultReturnTo;
    try {
      const url = new URL(value);
      if (this.returnOrigins.includes(url.origin)) return url.toString();
    } catch {
      // 非法 URL 走默认地址
    }
    return this.defaultReturnTo;
  }
}
