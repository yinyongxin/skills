import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  PayloadTooLargeException,
} from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import type { UploadFile } from "../files.types";
import { FILE_STORAGE, type FileStorage } from "../storage/file-storage";

/** 单次上传的校验策略，由业务域决定，不在存储层硬编码 */
export interface UploadPolicy {
  /** 用于错误提示，如「文件」「头像」「商品图片」 */
  label: string;
  maxBytes: number;
  allowedMime: readonly string[];
  /** 可选：按文件头识别真实类型，返回 null 表示内容不合法 */
  detectMime?: (buffer: Buffer) => string | null;
  /** 自定义「类型不支持」提示 */
  unsupportedTypeMessage?: string;
  /** 自定义「内容与类型不一致」提示 */
  invalidContentMessage?: string;
}

export interface StoredUpload {
  storageKey: string;
  mimeType: string;
  size: number;
  checksum: string;
}

/** 统一 MIME 归一化：小写、去参数，兼容 image/jpg */
export const normalizeMimeType = (value: string): string => {
  const mime = value.toLowerCase().split(";")[0]?.trim() ?? "";
  return mime === "image/jpg" ? "image/jpeg" : mime;
};

const assertKeyPrefix = (prefix: string): string => {
  const segments = prefix.split("/");
  if (
    !prefix ||
    prefix.startsWith("/") ||
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error(`非法存储前缀：${prefix}`);
  }
  return prefix;
};

/**
 * 统一上传流水线：校验 → 生成 key → checksum → 写入存储。
 *
 * 只返回存储结果，不碰数据库；元数据由各业务域自己写，
 * 写库失败时调用 `remove` 回收内容，保证不产生孤儿文件。
 */
@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(@Inject(FILE_STORAGE) private readonly storage: FileStorage) {}

  async put(
    file: UploadFile | undefined,
    options: { keyPrefix: string; policy: UploadPolicy },
  ): Promise<StoredUpload> {
    const { policy } = options;
    if (!file) throw new BadRequestException(`请选择要上传的${policy.label}`);
    if (file.size === 0) throw new BadRequestException("不能上传空文件");
    if (file.size > policy.maxBytes) {
      throw new PayloadTooLargeException(
        `${policy.label}不能超过 ${Math.round(policy.maxBytes / 1024 / 1024)}MB`,
      );
    }

    const mimeType = normalizeMimeType(file.mimetype);
    if (!policy.allowedMime.includes(mimeType)) {
      throw new BadRequestException(
        policy.unsupportedTypeMessage ??
          `不支持的文件类型：${mimeType || "未知"}`,
      );
    }

    if (policy.detectMime) {
      const detected = policy.detectMime(file.buffer);
      if (!detected || detected !== mimeType) {
        throw new BadRequestException(
          policy.invalidContentMessage ?? "文件内容与声明的类型不一致",
        );
      }
    }

    const storageKey = `${assertKeyPrefix(options.keyPrefix)}/${randomUUID()}`;
    const checksum = createHash("sha256").update(file.buffer).digest("hex");

    await this.storage.put(storageKey, file.buffer);
    return { storageKey, mimeType, size: file.size, checksum };
  }

  get(storageKey: string): Promise<Buffer> {
    return this.storage.get(storageKey);
  }

  /**
   * 删除内容。存储清理失败只记 warn，不阻塞业务删除；
   * 用于「删除元数据后清内容」和「写库失败回收」两种场景。
   */
  async remove(storageKey: string, description = "文件"): Promise<void> {
    try {
      await this.storage.delete(storageKey);
    } catch (error) {
      this.logger.warn(
        `清理${description}内容失败 key=${storageKey}: ${String(error)}`,
      );
    }
  }
}
