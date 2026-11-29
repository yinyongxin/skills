# TenantSwitcher

## 职责

全局当前租户切换器。数据来自 `TenantProvider`（`/me/tenants`），切换后写入 `localStorage` 并触发全局权限 Provider 重新加载。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `TenantSwitcher.tsx` | `TenantSwitcher` 独立 Select；`TenantMenu` 用户面板里的二级菜单 |
| `index.tsx` | barrel，只 re-export |

## 使用位置

- `UserMenu` 用户信息面板使用 `TenantMenu`（Menu.Sub），避免 Select 的 Portal 被外层菜单 outside-click 抢点击
- `TenantSwitcher` 保留给需要独立 Select 的场景

## 注意

- 租户成员页（`/access/tenant-members/:tenantId`）的租户来自路由，切换入口在该页隐藏
- 只负责切换全局租户，不负责跳转页面；角色页、成员页、文件页会随当前租户自动刷新
