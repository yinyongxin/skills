import { Injectable } from "@nestjs/common";
import type { UserAsset } from "../../generated/prisma/client";
import type { UserAssetKind } from "../../generated/prisma/enums";
import { PrismaService } from "../../prisma/prisma.service";

/** 用户图片资产元数据（全局表，按 userId + kind 唯一） */
@Injectable()
export class UserAssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(userId: string, kind: UserAssetKind): Promise<UserAsset | null> {
    return this.prisma.scoped.userAsset.findUnique({
      where: { userId_kind: { userId, kind } },
    });
  }

  upsert(
    userId: string,
    kind: UserAssetKind,
    data: { storageKey: string; mimeType: string; size: number },
  ): Promise<UserAsset> {
    return this.prisma.scoped.userAsset.upsert({
      where: { userId_kind: { userId, kind } },
      create: { userId, kind, ...data },
      update: data,
    });
  }

  async remove(userId: string, kind: UserAssetKind): Promise<void> {
    await this.prisma.scoped.userAsset.deleteMany({ where: { userId, kind } });
  }
}
