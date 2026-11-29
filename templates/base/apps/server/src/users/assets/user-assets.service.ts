import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { UserAsset } from "../../generated/prisma/client";
import type { UserAssetKind } from "../../generated/prisma/enums";
import type { UploadFile } from "../../files/files.types";
import { UploadService } from "../../files/upload/upload.service";
import { AssetUrlService } from "./asset-url.service";
import {
  USER_ASSET_KINDS,
  type AssetSignatureQueryDto,
  type UserAssetResponseDto,
} from "./dto/user-asset.dto";
import {
  ASSET_IMAGE_MIME_TYPES,
  detectImageMimeType,
} from "./image-signature";
import { UserAssetsRepository } from "./user-assets.repository";

/**
 * 用户头像 / 个人背景。
 *
 * - 每个用户每种资产只保留一张，重复上传即替换（旧内容异步清理）
 * - 只接受 PNG / JPEG / WebP，并校验文件头，拒绝改扩展名的 HTML / SVG
 * - 读取走签名 URL，不暴露静态目录
 */
@Injectable()
export class UserAssetsService {
  private readonly maxSizeBytes: Record<UserAssetKind, number>;

  constructor(
    private readonly assets: UserAssetsRepository,
    private readonly urls: AssetUrlService,
    private readonly uploads: UploadService,
    config: ConfigService,
  ) {
    this.maxSizeBytes = {
      avatar: config.getOrThrow<number>("assets.avatarMaxSizeMb") * 1024 * 1024,
      background:
        config.getOrThrow<number>("assets.backgroundMaxSizeMb") * 1024 * 1024,
    };
  }

  /** 已存在时返回带签名的 URL，供 /me 拼装资料 */
  urlFor(userId: string, kind: UserAssetKind, updatedAt: Date): string {
    return this.urls.build(userId, kind, updatedAt);
  }

  async replace(
    userId: string,
    kind: UserAssetKind,
    file: UploadFile | undefined,
  ): Promise<UserAssetResponseDto> {
    const existing = await this.assets.find(userId, kind);
    const stored = await this.uploads.put(file, {
      keyPrefix: ["users", userId, kind].join("/"),
      policy: {
        label: kind === "avatar" ? "头像" : "背景图",
        maxBytes: this.maxSizeBytes[kind],
        allowedMime: ASSET_IMAGE_MIME_TYPES,
        detectMime: detectImageMimeType,
        unsupportedTypeMessage: "只支持 PNG / JPEG / WebP 图片",
        invalidContentMessage: "文件内容不是有效的图片",
      },
    });

    try {
      const row = await this.assets.upsert(userId, kind, {
        storageKey: stored.storageKey,
        mimeType: stored.mimeType,
        size: stored.size,
      });
      if (existing && existing.storageKey !== stored.storageKey) {
        await this.uploads.remove(existing.storageKey, "旧图片");
      }
      return this.toDto(row);
    } catch (error) {
      // 元数据写入失败时回收刚写入的内容，避免孤儿文件
      await this.uploads.remove(stored.storageKey, "孤儿图片");
      throw error;
    }
  }

  async remove(userId: string, kind: UserAssetKind): Promise<void> {
    const existing = await this.assets.find(userId, kind);
    if (!existing) return;

    await this.assets.remove(userId, kind);
    await this.uploads.remove(existing.storageKey, "图片");
  }

  /** 删除用户前清理其所有图片内容（元数据随用户级联删除） */
  async removeAll(userId: string): Promise<void> {
    for (const kind of USER_ASSET_KINDS) {
      await this.remove(userId, kind);
    }
  }

  /** 签名 URL 读取：验签 → 校验版本 → 从存储读内容 */
  async read(
    userId: string,
    kind: UserAssetKind,
    query: AssetSignatureQueryDto,
  ): Promise<{ buffer: Buffer; mimeType: string; version: string }> {
    const valid = this.urls.verify({
      userId,
      kind,
      version: query.v,
      exp: query.exp,
      sig: query.sig,
    });
    if (!valid) throw new NotFoundException("图片不存在");

    const row = await this.assets.find(userId, kind);
    if (!row) throw new NotFoundException("图片不存在");

    const version = row.updatedAt.getTime().toString(36);
    if (version !== query.v) throw new NotFoundException("图片不存在");

    try {
      const buffer = await this.uploads.get(row.storageKey);
      return { buffer, mimeType: row.mimeType, version };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new NotFoundException("图片内容不存在");
      }
      throw error;
    }
  }

  private toDto(row: UserAsset): UserAssetResponseDto {
    return {
      kind: row.kind,
      url: this.urls.build(row.userId, row.kind, row.updatedAt),
      mimeType: row.mimeType,
      size: row.size,
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
