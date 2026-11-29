# lib/stores

Zustand stores：只放客户端状态，不放服务端数据。

| 文件 | 作用 | 持久化 |
| --- | --- | --- |
| `tenant-store.ts` | 当前选中的租户 ID | `starter.admin.tenantId` |
| `layout-store.ts` | 导航布局模式 `nested / double / header-mega-menu` | `starter.admin.layoutMode` |

## 边界

- 租户列表、成员、角色、文件、权限等来自接口的数据用 TanStack Query，不要复制进 store
- store 只保存 UI 选择、布局、开关等前端自己产生的状态
- 需要刷新服务端数据时，在 action 里调用 `queryClient.invalidateQueries()`，不要把数据写回 store
