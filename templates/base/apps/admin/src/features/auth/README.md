# auth — 统一登录跳转

## 职责

登录页已迁到认证服务（server 的 Eta 页面）。管理端不再渲染表单、不接触 token，只负责把未登录用户送到 `/auth/login`，之后靠 httpOnly Cookie 恢复会话。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `LoginPage.tsx` | `/login` 路由入口 |
| `LoginContent.tsx` | 立即跳转认证服务，保留旧路由兼容 |
| `index.ts` | 统一导出 |

## 关联

- 认证地址：`src/lib/auth-url.ts`（`VITE_AUTH_URL`，默认 `http://localhost:47100/starter/api/auth`）
- API 客户端：`src/lib/api-client.ts`（`credentials: "include"`，401 跳登录）
- 退出登录：`src/lib/use-auth-user.ts` 跳认证服务的 `/auth/logout`
- 服务端页面：`apps/server/src/auth/pages/`

## 同步要求

- 改登录路径时同步 `VITE_AUTH_URL`、`auth-url.ts` 与服务端 `AuthPagesService`
- 不要再引入 localStorage / Bearer token；浏览器侧统一用 Cookie
- 返回地址必须走服务端白名单（`AUTH_LOGIN_RETURN_ORIGINS`），前端不要自行拼任意 `returnTo`
