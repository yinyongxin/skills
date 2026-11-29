import { ApiProperty } from "@nestjs/swagger";

/** 当前登录用户的全局信息（单租户部署） */
export class MeResponseDto {
  @ApiProperty({ format: "uuid" })
  id!: string;

  @ApiProperty({ type: String, nullable: true, example: "admin@example.com" })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true, example: "示例管理员" })
  displayName!: string | null;

  @ApiProperty({ type: [String], description: "角色 code" })
  roles!: string[];

  @ApiProperty({
    type: [String],
    description: "权限点并集；admin 为 [\"*\"]",
  })
  permissions!: string[];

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
