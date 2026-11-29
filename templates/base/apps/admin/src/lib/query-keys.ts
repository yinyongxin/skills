/**
 * 管理端 Query Key 统一入口。
 *
 * 租户相关数据必须带 tenantId，切换租户后 key 自动变化；
 * 不要用无租户前缀的 key 缓存租户业务数据，否则会串租户。
 */
export const queryKeys = {
  me: ["me"] as const,
  myTenants: ["me", "tenants"] as const,
  tenant: (tenantId: string) => ["tenant", tenantId] as const,
  tenantMembership: (tenantId: string) =>
    ["tenant", tenantId, "membership"] as const,
} as const;
