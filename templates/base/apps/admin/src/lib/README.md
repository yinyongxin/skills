# lib

## 职责

管理端与框架/后端交互的基础设施：认证跳转、API 客户端、当前用户、权限判断、导航。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `api-client.ts` | 生成客户端配置：`credentials: "include"`，401 跳统一登录 |
| `auth-url.ts` | 认证服务地址与登录 / 退出 URL |
| `me.tsx` | `/me` Query Provider（角色、权限、头像） |
| `permissions.tsx` | 读取 `/me` 权限并做 `can()` 判断 |
| `navigation.ts` | 唯一导航树 `NAV_TREE` 与权限过滤 |
| `use-auth-user.ts` | 用户菜单数据与退出登录 |
| `api-error.ts` | 接口错误文案 |

## 约束

- 浏览器不再保存 token；会话是 httpOnly Cookie
- 权限只来自 `/me`，不要在前端自己拼角色权限
- 新增导航项先改 `NAV_TREE`，三种布局自动同步
