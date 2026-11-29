# query

TanStack Query 基础设施：只放 QueryClient 配置与 Query Key，不放业务 hook。

| 文件 | 作用 |
| --- | --- |
| `client.ts` | `queryClient`：staleTime / gcTime / retry / 窗口聚焦策略 |
| `keys.ts` | `queryKeys`：统一 Query Key；租户数据必须带 `tenantId` |

## 边界

- 服务端数据（`/me`、租户列表、权限、列表/详情）用 Query
- 客户端状态（当前租户、布局、Modal）放 `src/stores`，不要塞进 Query
- 新页面先加 key，再写 `useQuery` / `useMutation`；租户数据 key 必须包含 `tenantId`
- 登录/退出会 `queryClient.clear()`；需要跨页面刷新时用 `invalidateQueries`
