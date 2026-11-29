# lib — 前端基础设施

## 职责

放与业务无关的全局工具：认证存储、API 客户端配置、Provider 封装等；Query 与 Zustand 分别在 `src/query`、`src/stores`。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `auth.ts` | token / 邮箱的本地存储与登录态判断 |
| `api-client.ts` | 配置 OpenAPI 生成客户端：baseUrl、Bearer 注入、401 跳登录 |
| `api-error.ts` | 从生成客户端错误体提取可展示的 message（string / string[]） |
| `me.tsx` | `MeProvider` / `useMe()`：用 Query 加载 `/me`，提供平台管理员标记 |
| `permissions.tsx` | `TenantPermissionsProvider` / `usePermissions()`：用 Query 加载指定租户 membership 与权限并集 |
| `tenant.tsx` | `TenantProvider` / `useTenant()`：租户列表用 Query，当前选中的 tenantId 用 Zustand |
| `navigation.ts` | `NAV_TREE` / `useNavigation()`：管理端导航唯一数据源与权限过滤（平台专属 / 租户权限点） |

## 注意事项

- **服务端数据用 TanStack Query**：`/me`、租户列表、权限、后续列表/详情；Query Key 带租户维度
- **客户端状态用 Zustand**：当前选中的租户、布局模式、Modal/侧栏等 UI 状态；不要把接口数据复制进 store
- 导航 `NavNode.permission` 类型是 `PermissionCode`，只能引用 `packages/shared` 已定义的权限点；需要多权限时用 `NavNode.permissions.all` / `.any` 显式表达语义，不要用裸 `string[]`
- 登录成功与退出会 `queryClient.clear()`，避免换账号复用上一个用户的缓存
- `api-client.ts` 是**副作用模块**：在应用入口 `import "./lib/api-client"` 一次即可，不要重复导入。
- 401 跳转使用 `window.location`，避免依赖路由实例。
- 生产环境 token 建议放 httpOnly cookie；当前模板用 localStorage 便于演示。
