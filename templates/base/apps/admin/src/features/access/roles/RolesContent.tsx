import { PermissionGate } from "@/components/Permission";
import { PERMISSIONS } from "@starter/shared";
import { RolesTable } from "./RolesTable";

/** 角色页入口：单租户部署，直接展示全局角色表 */
export const RolesContent = () => (
  <PermissionGate permission={PERMISSIONS.roleRead}>
    <RolesTable />
  </PermissionGate>
);
