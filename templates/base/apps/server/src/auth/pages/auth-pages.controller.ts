import {
  Body,
  Controller,
  Get,
  HttpCode,
  Ip,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { Public } from "@nestjs/authentication";
import { API_ROUTES, asRoute } from "../../shared";
import { CredentialsService } from "../credentials.service";
import { AuthPagesService } from "./auth-pages.service";

/**
 * 浏览器 SSO 入口：服务端渲染登录页，登录成功写 httpOnly 会话 Cookie。
 *
 * - GET  /auth/login?returnTo=...  登录页
 * - POST /auth/login               表单登录（urlencoded）
 * - GET  /auth/logout?returnTo=... 清会话并跳回登录页
 *
 * JSON 客户端继续用 /auth/sign-in 与 Bearer token；两套凭证 provider 并存。
 */
@ApiExcludeController()
@Controller(asRoute(API_ROUTES.auth))
export class AuthPagesController {
  constructor(
    private readonly pages: AuthPagesService,
    private readonly credentials: CredentialsService,
  ) {}

  @Public()
  @Get(asRoute(API_ROUTES.authLogin))
  login(
    @Query("returnTo") returnTo: string | undefined,
    @Res() res: Response,
  ): void {
    res
      .type("html")
      .send(this.pages.renderLogin({ returnTo: this.pages.safeReturnTo(returnTo) }));
  }

  @Public()
  @Post(asRoute(API_ROUTES.authLogin))
  @HttpCode(200)
  async submit(
    @Body() body: Record<string, string | undefined>,
    @Ip() ip: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const email = (body.email ?? "").trim();
    const password = body.password ?? "";
    const returnTo = this.pages.safeReturnTo(body.returnTo);

    if (!email || !password) {
      res.type("html").send(
        this.pages.renderLogin({
          email,
          error: "请输入邮箱和密码",
          returnTo,
        }),
      );
      return;
    }

    try {
      await this.credentials.signInWithCookie(
        email,
        password,
        ip,
        req.headers["user-agent"] ?? "",
      );
      res.redirect(303, returnTo);
    } catch (error) {
      // 只把密码错误渲染成页面；限流 / 跨站登录等异常按原状态码抛出
      if (!(error instanceof UnauthorizedException)) throw error;
      res.type("html").send(
        this.pages.renderLogin({
          email,
          error: "邮箱或密码不正确",
          returnTo,
        }),
      );
    }
  }

  @Public()
  @Get(asRoute(API_ROUTES.authLogout))
  async logout(@Res() res: Response): Promise<void> {
    await this.credentials.signOutCookie();
    res.redirect(
      303,
      `${this.pages.loginPath}?returnTo=${encodeURIComponent(this.pages.defaultReturnTo)}`,
    );
  }
}
