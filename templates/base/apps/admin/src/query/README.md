# query

## 职责

管理端 TanStack Query 基础设施：QueryClient 与 Query Key。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `client.ts` | QueryClient 实例与默认重试策略 |
| `keys.ts` | 统一 Query Key（me / users / roles / permissions / files） |

## 约束

- 新页面先加 key，再写 `useQuery` / `useMutation`
- 单租户部署不需要按 tenantId 分片；不要重新引入租户前缀
- 登录 / 退出时清理 Query 缓存（见 `lib/api-client.ts` 与登录跳转）
- Query 只存服务端状态；表单、弹窗、选中项用组件状态或 Zustand
