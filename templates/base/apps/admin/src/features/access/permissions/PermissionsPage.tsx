import { PageShell } from "@/components/PageShell";
import { PermissionGate } from "@/components/Permission";
import { PERMISSIONS } from "@starter/shared";
import { PermissionsContent } from "./PermissionsContent";

/** 权限点目录：只读，由后端 seed / 迁移维护 */
export const PermissionsPage = () => (
  <PageShell title="权限点" description="查看后端定义的权限点目录">
    <PermissionGate permission={PERMISSIONS.roleRead}>
      <PermissionsContent />
    </PermissionGate>
  </PageShell>
);
