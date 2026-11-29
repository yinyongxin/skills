import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";

/** 入参：邮箱密码登录 */
export class SignInDto {
  @ApiProperty({ example: "admin@example.com", description: "登录邮箱" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "********", description: "登录密码" })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

/** 出参：只返回 token，不暴露用户字段 */
export class SignInResponseDto {
  @ApiProperty({ description: "Bearer access token" })
  accessToken!: string;

  @ApiProperty({ description: "单次使用的刷新令牌；用 /auth/refresh 换取新的一对" })
  refreshToken!: string;

  @ApiProperty({ example: "Bearer" })
  tokenType!: string;

  @ApiProperty({ description: "access token 剩余有效秒数", example: 900 })
  expiresIn!: number;
}

/** 入参：刷新 / 退出登录都只需要 refresh token */
export class RefreshTokenDto {
  @ApiProperty({ description: "登录或上次刷新返回的 refreshToken" })
  @IsString()
  @MinLength(1)
  @MaxLength(512)
  refreshToken!: string;
}
