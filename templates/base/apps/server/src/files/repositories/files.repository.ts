import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import type { FileCategory, QueryFilesDto } from "../dto/query-files.dto";

const DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/json",
  "text/csv",
  "text/markdown",
  "text/plain",
] as const;

const categoryWhere = (
  category: FileCategory | undefined,
): Prisma.StoredFileWhereInput => {
  if (!category) return {};
  if (category === "image") return { mimeType: { startsWith: "image/" } };

  const document: Prisma.StoredFileWhereInput = {
    OR: [
      { mimeType: { startsWith: "text/" } },
      { mimeType: { in: [...DOCUMENT_MIME_TYPES] } },
    ],
  };
  if (category === "document") return document;

  return {
    NOT: [
      { mimeType: { startsWith: "image/" } },
      { mimeType: { startsWith: "text/" } },
      { mimeType: { in: [...DOCUMENT_MIME_TYPES] } },
    ],
  };
};

const uploadedBySelect = {
  select: { displayName: true, email: true },
} as const;

@Injectable()
export class FilesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: QueryFilesDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.StoredFileWhereInput = {
      ...(query.keyword
        ? { originalName: { contains: query.keyword, mode: "insensitive" } }
        : {}),
      ...categoryWhere(query.category),
    };

    const [total, rows] = await Promise.all([
      this.prisma.storedFile.count({ where }),
      this.prisma.storedFile.findMany({
        where,
        include: { uploadedBy: uploadedBySelect },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { total, rows, page, pageSize };
  }

  findById(id: string) {
    return this.prisma.storedFile.findUnique({
      where: { id },
      include: { uploadedBy: uploadedBySelect },
    });
  }

  create(data: Prisma.StoredFileUncheckedCreateInput) {
    return this.prisma.storedFile.create({
      data,
      include: { uploadedBy: uploadedBySelect },
    });
  }

  async remove(id: string) {
    const result = await this.prisma.storedFile.deleteMany({ where: { id } });
    return result.count > 0;
  }
}
