import { useCallback, useMemo } from "react";
import { useMe } from "./me";

/**
 * 部署级权限：直接读 `/me` 返回的角色与权限并集。
 * 前端只做展示层收口，真正的拦截以后端 403 为准。
 */
export const usePermissions = () => {
  const { me, loading, error } = useMe();
  const permissions = useMemo(() => me?.permissions ?? [], [me?.permissions]);
  const roles = useMemo(() => me?.roles ?? [], [me?.roles]);

  const can = useCallback(
    (permission: string) =>
      permissions.includes("*") || permissions.includes(permission),
    [permissions],
  );

  return {
    roles,
    permissions,
    loading,
    error,
    can,
  };
};
