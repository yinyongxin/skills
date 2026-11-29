import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { Center, Loader } from "@mantine/core";
import {
  meControllerTenants,
  type TenantSummaryDto,
} from "@starter/api/generated";
import { getApiErrorMessage } from "./api-error";
import { queryKeys } from "../query/keys";
import { useTenantStore } from "../stores/tenant-store";
import { TenantPermissionsProvider } from "./permissions";

type TenantState = {
  tenants: TenantSummaryDto[];
  tenantId: string | null;
  setTenantId: (id: string) => void;
  loading: boolean;
  error: string | null;
};

const DEFAULTS: TenantState = {
  tenants: [],
  tenantId: null,
  setTenantId: () => undefined,
  loading: false,
  error: null,
};

const TenantContext = createContext<TenantState>(DEFAULTS);

/**
 * 全局当前租户：导航、角色页共用。
 *
 * - 租户列表是服务端状态 → TanStack Query
 * - 当前选中的 tenantId 是客户端状态 → Zustand（沿用旧 localStorage key）
 */
export const TenantProvider = ({ children }: { children: ReactNode }) => {
  const query = useQuery({
    queryKey: queryKeys.myTenants,
    queryFn: async () => {
      const res = await meControllerTenants();
      if (res.error || !res.data) {
        throw new Error(getApiErrorMessage(res.error, "加载租户列表失败"));
      }
      return res.data;
    },
  });

  const tenants = query.data ?? [];
  const storedTenantId = useTenantStore((state) => state.tenantId);
  const setStoredTenantId = useTenantStore((state) => state.setTenantId);

  const tenantId = useMemo(
    () =>
      tenants.find((tenant) => tenant.id === storedTenantId)?.id ??
      tenants.find((tenant) => tenant.slug === "default")?.id ??
      tenants[0]?.id ??
      null,
    [tenants, storedTenantId],
  );

  // 等租户列表加载完再同步 store；否则 loading 阶段会把已持久化的租户误判为无效并回落到默认租户
  useEffect(() => {
    if (query.isPending) return;
    if (tenantId !== storedTenantId) setStoredTenantId(tenantId);
  }, [query.isPending, tenantId, storedTenantId, setStoredTenantId]);

  const setTenantId = useCallback(
    (id: string) => {
      // 只允许切换到当前用户真实所属的租户；平台管理员跨租户查看成员页时不能污染全局租户上下文
      if (!tenants.some((tenant) => tenant.id === id)) return;
      setStoredTenantId(id);
    },
    [tenants, setStoredTenantId],
  );

  const value = useMemo(
    () => ({
      tenants,
      tenantId,
      setTenantId,
      loading: query.isPending,
      error: query.error instanceof Error ? query.error.message : null,
    }),
    [tenants, tenantId, setTenantId, query.isPending, query.error],
  );

  return (
    <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
  );
};

export const useTenant = () => useContext(TenantContext);

/**
 * 等租户列表加载完，再为当前租户挂权限 Provider。
 * 无租户时不挂：usePermissions 默认拒绝，导航只显示通用菜单。
 */
export const GlobalTenantPermissions = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { tenantId, loading } = useTenant();
  if (loading) {
    return (
      <Center h="100vh">
        <Loader size="sm" />
      </Center>
    );
  }
  if (!tenantId) return <>{children}</>;
  return (
    <TenantPermissionsProvider tenantId={tenantId}>
      {children}
    </TenantPermissionsProvider>
  );
};
