# auth/pages

服务端渲染的浏览器登录入口（Eta），用于跨应用共享 Cookie 会话。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `auth-pages.controller.ts` | `GET/POST /auth/login`、`GET /auth/logout`（均 `@Public()`） |
| `auth-pages.service.ts` | Eta 初始化、登录页数据、`returnTo` 白名单校验 |
| `templates/` | `login.eta` 等页面模板 |

## 约束

- 登录表单直接 POST 到认证服务，成功后由 `SignInService` 写 httpOnly Cookie；页面不接触 token
- `returnTo` 只允许 `AUTH_LOGIN_RETURN_ORIGINS` 中的来源，防止开放重定向
- 退出登录是 `GET /auth/logout`（低风险状态变更）；需要严格语义时改为确认页 + POST
- 模板只消费 `AuthPagesService` 组装的数据，不在模板里查库
- 构建时模板由 `scripts/copy-auth-templates.mjs` 复制进 `dist`，新增目录注意同步
