import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import type { UserAsset } from "../../generated/prisma/client";
import type { UserAssetKind } from "../../generated/prisma/enums";
import { FILE_STORAGE, type FileStorage } from "../../files/storage/file-storage";
import type { UploadFile } from "../../files/files.types";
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

const ALLOWED_MIME_TYPES = new Set<string>(ASSET_IMAGE_MIME_TYPES);

/**
 * 用户头像 / 个人背景。
 *
 * - 每个用户每种资产只保留一张，重复上传即替换（旧内容异步清理）
 * - 只接受 PNG / JPEG / WebP，并校验文件头，拒绝改扩展名的 HTML / SVG
 * - 读取走签名 URL，不暴露静态目录
 */
@Injectable()
export class UserAssetsService {
  private readonly logger = new Logger(UserAssetsService.name);
  private readonly maxSizeBytes: Record<UserAssetKind, number>;

  constructor(
    private readonly assets: UserAssetsRepository,
    private readonly urls: AssetUrlService,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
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
    if (!file) throw new BadRequestException("请选择要上传的图片");
    if (file.size === 0) throw new BadRequestException("不能上传空文件");

    const maxSize = this.maxSizeBytes[kind];
    if (file.size > maxSize) {
      throw new PayloadTooLargeException(
        `${kind === "avatar" ? "头像" : "背景图"}不能超过 ${Math.round(maxSize / 1024 / 1024)}MB`,
      );
    }

    const declared = this.normalizeMimeType(file.mimetype);
    if (!ALLOWED_MIME_TYPES.has(declared)) {
      throw new BadRequestException("只支持 PNG / JPEG / WebP 图片");
    }

    const actual = detectImageMimeType(file.buffer);
    if (!actual) {
      throw new BadRequestException("文件内容不是有效的图片");
    }
    if (actual !== declared) {
      throw new BadRequestException("文件类型与内容不一致");
    }

    const existing = await this.assets.find(userId, kind);
    const storageKey = ["users", userId, kind, randomUUID()].join("/");

    await this.storage.put(storageKey, file.buffer);
    try {
      const row = await this.assets.upsert(userId, kind, {
        storageKey,
        mimeType: actual,
        size: file.size,
      });
      if (existing && existing.storageKey !== storageKey) {
        await this.storage.delete(existing.storageKey).catch((error: unknown) => {
          this.logger.warn(
            `清理旧图片失败 key=${existing.storageKey}: ${String(error)}`,
          );
        });
      }
      return this.toDto(row);
    } catch (error) {
      // 元数据写入失败时回收刚写入的内容，避免孤儿文件
      await this.storage.delete(storageKey).catch((cleanupError: unknown) => {
        this.logger.warn(
          `清理孤儿图片失败 key=${storageKey}: ${String(cleanupError)}`,
        );
      });
      throw error;
    }
  }

  async remove(userId: string, kind: UserAssetKind): Promise<void> {
    const existing = await this.assets.find(userId, kind);
    if (!existing) return;

    await this.assets.remove(userId, kind);
    await this.storage.delete(existing.storageKey).catch((error: unknown) => {
      this.logger.warn(
        `删除图片内容失败 key=${existing.storageKey}: ${String(error)}`,
      );
    });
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
      const buffer = await this.storage.get(row.storageKey);
      return { buffer, mimeType: row.mimeType, version };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new NotFoundException("图片内容不存在");
      }
      throw error;
    }
  }

  private normalizeMimeType(value: string): string {
    const mime = value.toLowerCase().split(";")[0]?.trim() ?? "";
    return mime === "image/jpg" ? "image/jpeg" : mime;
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
