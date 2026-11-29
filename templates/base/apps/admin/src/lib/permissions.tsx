import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import {
  tenantControllerMembership,
  type MembershipDto,
} from "@starter/api/generated";
import { getApiErrorMessage } from "./api-error";
import { queryKeys } from "../query/keys";

type TenantPermissionsState = {
  tenantId: string;
  membership: MembershipDto | null;
  permissions: string[];
  loading: boolean;
  error: string | null;
  /** 权限判断：owner/admin 的 ["*"] 直接放行 */
  can: (permission: string) => boolean;
};

const DEFAULTS: TenantPermissionsState = {
  tenantId: "",
  membership: null,
  permissions: [],
  loading: false,
  error: null,
  can: () => false,
};

const TenantPermissionsContext = createContext<TenantPermissionsState | null>(
  null,
);

/**
 * 加载当前用户在指定租户下的 membership（角色 + 权限并集）。
 * 权限由后端按请求实时计算，前端只做展示层收口；真正拦截以后端 403 为准。
 *
 * Query Key 带 tenantId：切换租户自动换缓存，不会串租户。
 */
export const TenantPermissionsProvider = ({
  tenantId,
  children,
}: {
  tenantId: string;
  children: ReactNode;
}) => {
  const query = useQuery({
    queryKey: queryKeys.tenantMembership(tenantId),
    enabled: Boolean(tenantId),
    queryFn: async () => {
      const res = await tenantControllerMembership({ path: { tenantId } });
      if (res.error || !res.data) {
        throw new Error(
          getApiErrorMessage(res.error, "无法读取当前租户权限"),
        );
      }
      return res.data;
    },
  });

  const membership = query.data ?? null;
  const permissions = useMemo(
    () => membership?.permissions ?? [],
    [membership],
  );
  const can = useCallback(
    (permission: string) =>
      permissions.includes("*") || permissions.includes(permission),
    [permissions],
  );

  const value = useMemo(
    () => ({
      tenantId,
      membership,
      permissions,
      loading: Boolean(tenantId) && query.isPending,
      error: query.error instanceof Error ? query.error.message : null,
      can,
    }),
    [tenantId, membership, permissions, query.isPending, query.error, can],
  );

  return (
    <TenantPermissionsContext.Provider value={value}>
      {children}
    </TenantPermissionsContext.Provider>
  );
};

/** Provider 外默认拒绝；租户页面必须包在 TenantPermissionsProvider 里 */
export const usePermissions = (): TenantPermissionsState =>
  useContext(TenantPermissionsContext) ?? DEFAULTS;
