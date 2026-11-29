import { PageShell } from "@/components/PageShell";
import { PermissionGate } from "@/components/Permission";
import { PERMISSIONS } from "@starter/shared";
import { UsersContent } from "./UsersContent";

/** 成员管理：页面壳 + 权限门禁 */
export const UsersPage = () => (
  <PageShell title="成员" description="管理部署成员、状态与角色">
    <PermissionGate permission={PERMISSIONS.userRead}>
      <UsersContent />
    </PermissionGate>
  </PageShell>
);
