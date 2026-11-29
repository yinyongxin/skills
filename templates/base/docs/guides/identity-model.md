# 身份与权限模型（单租户）

## 部署模型

一个部署对应一个组织或一个独立应用：

```
一个部署
├── 一套数据库
├── 一个认证入口（auth 域 / 登录页）
└── 一组用户与全局角色
```

隔离靠部署边界，不使用 `tenantId`、RLS 或租户切换器。客服端多客户场景采用「一个客户一套部署」。

## 数据关系

```
User ──< UserRole >── Role ──< RolePermission >── Permission
  │
  ├──< UserSession
  ├──< RefreshTokenFamily ──< RefreshToken
  ├──< UserAsset（头像 / 背景）
  └──< StoredFile（上传人）
```

- `User`：部署成员，邮箱 + 密码哈希；`status` 为 `active / disabled`
- `Role`：部署级角色，`code` 全局唯一；`admin / member` 是内置角色
- `Permission`：后端契约，由 seed / 迁移维护，接口只读
- `UserRole` / `RolePermission`：联合主键关联表
- `UserSession`：服务端会话，Cookie / JWT 的 `sid` 指向这里
- `RefreshTokenFamily` / `RefreshToken`：Bearer 客户端的单次刷新令牌

## 认证方式

| 客户端 | 凭证 | 说明 |
| --- | --- | --- |
| 浏览器（admin / client） | httpOnly Cookie | 统一登录页写 Cookie，业务应用不再存 token |
| CLI / 移动端 / 测试 | Bearer JWT + refresh token | 短期 access token，refresh 单次使用并轮换 |

两套凭证由 `SessionAuth`（order 0）与 `JwtAuth`（order 1）同时支持，互不影响。

## 授权

- 接口用 `@RequirePermission(PERMISSIONS.xxx)` 声明权限点
- `PermissionsGuard` 读取用户所有角色的权限并集
- `admin` 角色视为拥有全部权限（`["*"]`）
- 前端 `<Can>` / `<PermissionGate>` 只做展示收口，后端必须再次校验

## 不再包含

- `Tenant` / `UserTenant` / `PlatformAdmin`
- `tenantId` 字段、RLS、`@TenantTx()`
- 租户切换器、租户管理页、平台管理员等级

如果未来确实需要多租户，应作为独立产品或独立模板重新设计，而不是在单租户基座里零散加回。
