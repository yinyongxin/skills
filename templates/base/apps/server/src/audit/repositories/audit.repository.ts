import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

export interface AuditListParams {
  skip: number;
  take: number;
  action?: string;
  resource?: string;
  result?: "success" | "failure";
  actorUserId?: string;
  traceId?: string;
  keyword?: string;
  start?: Date;
  end?: Date;
}

@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(params: AuditListParams) {
    const where = this.buildWhere(params);
    return Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: params.skip,
        take: params.take,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
  }

  findById(id: string) {
    return this.prisma.auditLog.findUnique({ where: { id } });
  }

  private buildWhere(params: AuditListParams): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {};

    if (params.action) where.action = params.action;
    if (params.resource) where.resource = params.resource;
    if (params.result) where.result = params.result;
    if (params.actorUserId) where.actorUserId = params.actorUserId;
    if (params.traceId) where.traceId = params.traceId;

    if (params.start || params.end) {
      where.createdAt = {
        ...(params.start ? { gte: params.start } : {}),
        ...(params.end ? { lte: params.end } : {}),
      };
    }

    if (params.keyword) {
      where.OR = [
        { summary: { contains: params.keyword, mode: "insensitive" } },
        { actorLabel: { contains: params.keyword, mode: "insensitive" } },
        { resourceId: { contains: params.keyword, mode: "insensitive" } },
        { action: { contains: params.keyword, mode: "insensitive" } },
        { resource: { contains: params.keyword, mode: "insensitive" } },
      ];
    }

    return where;
  }
}
