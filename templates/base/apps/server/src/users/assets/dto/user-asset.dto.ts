import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";
import type { UserAssetKind } from "../../../generated/prisma/enums";

export const USER_ASSET_KINDS: UserAssetKind[] = ["avatar", "background"];

export const isUserAssetKind = (value: string): value is UserAssetKind =>
  (USER_ASSET_KINDS as string[]).includes(value);

/** 图片读取端点的签名参数（公开路由，必须先验签再读文件） */
export class AssetSignatureQueryDto {
  @ApiProperty({ description: "资产版本（updatedAt 的 36 进制）" })
  @IsString()
  @IsNotEmpty()
  v!: string;

  @ApiProperty({ description: "过期时间（Unix 秒）" })
  @IsString()
  @IsNotEmpty()
  exp!: string;

  @ApiProperty({ description: "HMAC 签名" })
  @IsString()
  @IsNotEmpty()
  sig!: string;
}

export class UserAssetResponseDto {
  @ApiProperty({ enum: USER_ASSET_KINDS })
  kind!: UserAssetKind;

  @ApiProperty({ description: "带签名的只读图片地址" })
  url!: string;

  @ApiProperty()
  mimeType!: string;

  @ApiProperty({ description: "字节数" })
  size!: number;

  @ApiProperty({ format: "date-time" })
  updatedAt!: string;
}
