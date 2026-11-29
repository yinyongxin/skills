import { ApiProperty } from "@nestjs/swagger";

/** 当前登录用户的全局信息（不含租户上下文） */
export class MeResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: "admin@example.com" })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true, example: "示例管理员" })
  displayName!: string | null;

  @ApiProperty({ description: "是否为平台管理员（super / ops）" })
  isPlatformAdmin!: boolean;

  @ApiProperty({
    enum: ["super", "ops"],
    nullable: true,
    description: "平台管理员级别；非平台管理员为 null",
  })
  platformAdminLevel!: "super" | "ops" | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "头像地址（带签名，过期后重新请求 /me）",
  })
  avatarUrl!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "个人背景图地址（带签名，过期后重新请求 /me）",
  })
  backgroundUrl!: string | null;
}
