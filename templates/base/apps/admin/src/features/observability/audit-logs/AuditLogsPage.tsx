import { PageShell } from "@/components/PageShell";
import { PermissionGate } from "@/components/Permission";
import { PERMISSIONS } from "@starter/shared";
import { AuditLogsContent } from "./AuditLogsContent";

/** 审计日志：页面壳 + 权限门禁 */
export const AuditLogsPage = () => (
  <PageShell
    title="审计日志"
    description="关键写操作与登录事件（PostgreSQL，append-only）"
  >
    <PermissionGate permission={PERMISSIONS.auditRead}>
      <AuditLogsContent />
    </PermissionGate>
  </PageShell>
);
