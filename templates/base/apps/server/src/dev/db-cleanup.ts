import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

/** 用迁移账号连接：审计表 append-only，运行时账号没有 DELETE 权限 */
export function createAuditAdminClient(migrateUrl: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: migrateUrl }),
  });
}

export function countAuditLogs(prisma: PrismaClient): Promise<number> {
  return prisma.auditLog.count();
}

export function purgeAuditLogs(prisma: PrismaClient): Promise<number> {
  return prisma.auditLog.deleteMany().then((result) => result.count);
}
