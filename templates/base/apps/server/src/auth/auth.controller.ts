import {
  Body,
  Controller,
  HttpCode,
  Ip,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Public } from "@nestjs/authentication";
import { API_ROUTES, asRoute } from "../shared";
import { ErrorResponseDto } from "../dto/error-response.dto";
import { RateLimit } from "../common/decorators/rate-limit.decorator";
import { CredentialsService } from "./credentials.service";
import {
  RefreshTokenDto,
  SignInDto,
  SignInResponseDto,
} from "./dto/sign-in.dto";

/** 公开登录端点：只签发 access token，不建 session cookie（Bearer 客户端）。 */
@ApiTags("auth")
@Controller(asRoute(API_ROUTES.auth))
export class AuthController {
  constructor(private readonly credentials: CredentialsService) {}

  @ApiOperation({ summary: "邮箱密码登录，返回 Bearer access token（公开）" })
  @ApiCreatedResponse({ type: SignInResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiTooManyRequestsResponse({ type: ErrorResponseDto })
  @Public()
  @Post(asRoute(API_ROUTES.authSignIn))
  signIn(
    @Body() dto: SignInDto,
    @Ip() ip: string,
    @Req() req: Request,
  ): Promise<SignInResponseDto> {
    const userAgent = req.headers["user-agent"] ?? "";
    return this.credentials.signIn(dto.email, dto.password, ip, userAgent);
  }

  @ApiOperation({ summary: "用 refresh token 换新的 access token（公开）" })
  @ApiCreatedResponse({ type: SignInResponseDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto })
  @ApiTooManyRequestsResponse({ type: ErrorResponseDto })
  @Public()
  @Post(asRoute(API_ROUTES.authRefresh))
  @RateLimit({ limit: 60, windowSeconds: 60 })
  refresh(@Body() dto: RefreshTokenDto): Promise<SignInResponseDto> {
    return this.credentials.refresh(dto.refreshToken);
  }

  @ApiOperation({ summary: "退出登录：撤销 refresh token（公开）" })
  @ApiNoContentResponse()
  @HttpCode(204)
  @Public()
  @Post(asRoute(API_ROUTES.authSignOut))
  @RateLimit({ limit: 60, windowSeconds: 60 })
  async signOut(@Body() dto: RefreshTokenDto): Promise<void> {
    await this.credentials.signOut(dto.refreshToken);
  }
}
