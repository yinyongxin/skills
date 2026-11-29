# auth/pages/templates

服务端渲染的认证页模板（Eta）。

- `login.eta`：统一登录页，表单 POST 到 `/auth/login`
- 不依赖客户端 JS；样式内联，CSP 不需要放开第三方脚本
- 构建时由 `scripts/copy-auth-templates.mjs` 复制到 `dist/.../auth/pages/templates`

新增模板时只放 HTML 结构，数据由 `AuthPagesService` 组装；不要在模板里查库或拼 SQL。
