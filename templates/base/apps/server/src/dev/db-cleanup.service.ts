import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  countAuditLogs,
  createAuditAdminClient,
  purgeAuditLogs,
} from "./db-cleanup";

export type CleanupAction = "preview" | "test-tenants" | "audit-logs";

export interface CleanupResult {
  action: CleanupAction;
  /** 兼容旧开发页：单租户下没有测试租户可清理 */
  tenants: [];
  removedTenants: number;
  auditLogs: number;
  purgedAuditLogs: number;
}

/** 开发面板数据库维护：统计 / 清空审计日志（单租户，无测试租户清理） */
@Injectable()
export class DbCleanupService {
  private readonly migrateUrl: string;
  private running = false;

  constructor(config: ConfigService) {
    this.migrateUrl = config.get<string>("database.migrateUrl") ?? "";
  }

  async run(action: CleanupAction): Promise<CleanupResult> {
    if (this.running) {
      throw new ConflictException("已有清理任务在执行，请稍后再试");
    }
    if (!this.migrateUrl) {
      throw new ServiceUnavailableException(
        "需要配置 MIGRATE_DATABASE_URL 才能统计/清空 audit_logs",
      );
    }
    if (!["preview", "test-tenants", "audit-logs"].includes(action)) {
      throw new BadRequestException(`未知清理动作：${String(action)}`);
    }

    this.running = true;
    const admin = createAuditAdminClient(this.migrateUrl);
    try {
      const auditLogs = await countAuditLogs(admin);
      const purgedAuditLogs =
        action === "audit-logs" ? await purgeAuditLogs(admin) : 0;
      return {
        action,
        tenants: [],
        removedTenants: 0,
        auditLogs,
        purgedAuditLogs,
      };
    } finally {
      this.running = false;
      await admin.$disconnect();
    }
  }
}
