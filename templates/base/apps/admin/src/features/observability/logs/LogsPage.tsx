import { PageShell } from "@/components/PageShell";
import { PermissionGate } from "@/components/Permission";
import { PERMISSIONS } from "@starter/shared";
import { LogsContent } from "./LogsContent";

/** 日志检索：页面壳 + 权限门禁 */
export const LogsPage = () => (
  <PageShell
    title="日志"
    description="按时间、级别、traceId 检索请求日志（数据来自 Loki）"
  >
    <PermissionGate permission={PERMISSIONS.logRead}>
      <LogsContent />
    </PermissionGate>
  </PageShell>
);
