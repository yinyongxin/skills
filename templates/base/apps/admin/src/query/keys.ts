/**
 * 管理端 Query Key 统一入口。
 * 单租户部署：同一份数据只有一套缓存，不再按 tenantId 分片。
 */
export const queryKeys = {
  me: ["me"] as const,
  users: ["users"] as const,
  roles: ["roles"] as const,
  permissions: ["permissions"] as const,
  files: ["files"] as const,
} as const;
