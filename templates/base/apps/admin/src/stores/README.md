# stores

## 职责

管理端**客户端状态**（Zustand）：只放 UI 开关与本地偏好，不放服务端数据。

## 文件索引

| 文件 | 状态 | 持久化 key |
| --- | --- | --- |
| `layout-store.ts` | 导航布局模式 | `starter.admin.layoutMode` |

## 约束

- 服务端数据（用户、角色、文件、租户等）统一用 TanStack Query，不要复制进 store
- 当前登录用户来自 `/me`，不要在前端存 token / 角色副本
- 新增 store 先确认它不是服务端状态；需要持久化时显式写 key
