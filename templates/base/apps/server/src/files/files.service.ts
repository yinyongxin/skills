import { Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Prisma } from "../generated/prisma/client";
import type {
  FileListResponseDto,
  FileResponseDto,
} from "./dto/file-response.dto";
import type { QueryFilesDto } from "./dto/query-files.dto";
import type { UploadFile } from "./files.types";
import { FilesRepository } from "./repositories/files.repository";
import { UploadService } from "./upload/upload.service";

/** 允许上传的 MIME 类型；SVG / HTML 等可执行内容默认拒绝，避免存储型 XSS。 */
const ALLOWED_MIME_TYPES: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "text/markdown",
  "application/json",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/zip",
  "application/x-zip-compressed",
];

type FileRow = Prisma.StoredFileGetPayload<{
  include: { uploadedBy: { select: { displayName: true; email: true } } };
}>;

@Injectable()
export class FilesService {
  private readonly maxSizeBytes: number;

  constructor(
    private readonly files: FilesRepository,
    private readonly uploads: UploadService,
    config: ConfigService,
  ) {
    this.maxSizeBytes =
      config.getOrThrow<number>("files.maxSizeMb") * 1024 * 1024;
  }

  async list(
    tx: Prisma.TransactionClient,
    tenantId: string,
    query: QueryFilesDto,
  ): Promise<FileListResponseDto> {
    const { rows, total, page, pageSize } = await this.files.list(
      tx,
      tenantId,
      query,
    );
    return { items: rows.map((row) => this.toDto(row)), total, page, pageSize };
  }

  async upload(
    tx: Prisma.TransactionClient,
    tenantId: string,
    uploadedById: string,
    file: UploadFile | undefined,
  ): Promise<FileResponseDto> {
    const now = new Date();
    const stored = await this.uploads.put(file, {
      keyPrefix: [
        tenantId,
        String(now.getUTCFullYear()),
        String(now.getUTCMonth() + 1).padStart(2, "0"),
      ].join("/"),
      policy: {
        label: "文件",
        maxBytes: this.maxSizeBytes,
        allowedMime: ALLOWED_MIME_TYPES,
      },
    });

    try {
      const row = await this.files.create(tx, {
        tenantId,
        originalName: (file?.originalname ?? "").slice(0, 255),
        storageKey: stored.storageKey,
        mimeType: stored.mimeType,
        size: stored.size,
        checksum: stored.checksum,
        uploadedById,
      });
      return this.toDto(row);
    } catch (error) {
      // 元数据写入失败时回收刚写入的内容，避免产生孤儿文件
      await this.uploads.remove(stored.storageKey, "孤儿文件");
      throw error;
    }
  }

  async content(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const row = await this.files.findById(tx, tenantId, id);
    if (!row) throw new NotFoundException("文件不存在");

    try {
      const buffer = await this.uploads.get(row.storageKey);
      return { fileName: row.originalName, mimeType: row.mimeType, buffer };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new NotFoundException("文件内容不存在");
      }
      throw error;
    }
  }

  async remove(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
  ): Promise<void> {
    const row = await this.files.findById(tx, tenantId, id);
    if (!row) throw new NotFoundException("文件不存在");

    await this.files.remove(tx, tenantId, id);
    await this.uploads.remove(row.storageKey, "文件");
  }

  private toDto(row: FileRow): FileResponseDto {
    return {
      id: row.id,
      name: row.originalName,
      mimeType: row.mimeType,
      size: row.size,
      checksum: row.checksum,
      uploadedById: row.uploadedById,
      uploadedByName:
        row.uploadedBy?.displayName ?? row.uploadedBy?.email ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
