import { Injectable } from "@nestjs/common";
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from "@nestjs/authentication";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

/**
 * 官方认证包的 RefreshTokenStore 实现（PostgreSQL）。
 *
 * - token id 是 SHA-256，不是 uuid
 * - `markRefreshTokenUsed` 必须是条件更新，靠数据库保证并发下只有一个成功
 * - 族撤销单独记在 `refresh_token_families.revoked_at`，这样撤销后新落库的 token 也失效
 */
@Injectable()
export class PrismaRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.prisma.scoped.refreshToken.findUnique({
      where: { id },
    });
    return row ? this.toRecord(row) : undefined;
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    // 族先落库；token 插入失败最多留下一个空族，由过期清理回收
    await this.prisma.scoped.refreshTokenFamily.upsert({
      where: { id: record.familyId },
      create: {
        id: record.familyId,
        userId: record.userId,
        expiresAt: record.familyExpiresAt,
      },
      update: { expiresAt: record.familyExpiresAt },
    });

    await this.prisma.scoped.refreshToken.create({
      data: {
        id: record.id,
        familyId: record.familyId,
        userId: record.userId,
        claims: record.claims as Prisma.InputJsonValue | undefined,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        familyExpiresAt: record.familyExpiresAt,
        usedAt: record.usedAt,
      },
    });

    // 顺手清理过期族（级联删除 token），避免表无限增长
    await this.prisma.scoped.refreshTokenFamily.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const result = await this.prisma.scoped.refreshToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: at },
    });
    return result.count === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.prisma.scoped.refreshTokenFamily.updateMany({
      where: { id: familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const row = await this.prisma.scoped.refreshTokenFamily.findUnique({
      where: { id: familyId },
      select: { revokedAt: true },
    });
    // 查不到视为已撤销：宁可让用户重新登录，也不放行未知族
    return !row || row.revokedAt !== null;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.prisma.scoped.refreshTokenFamily.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private toRecord(row: {
    id: string;
    familyId: string;
    userId: string;
    createdAt: Date;
    expiresAt: Date;
    familyExpiresAt: Date;
    usedAt: Date | null;
    claims: Prisma.JsonValue | null;
  }): RefreshTokenRecord {
    return {
      id: row.id,
      familyId: row.familyId,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      familyExpiresAt: row.familyExpiresAt,
      usedAt: row.usedAt ?? undefined,
      claims: (row.claims ?? undefined) as Record<string, unknown> | undefined,
    };
  }
}
