# prisma — 数据访问

## 职责

`PrismaService` 继承 `PrismaClient`，直接提供 Prisma 查询入口。单租户部署不再有租户过滤、RLS、`scoped` 白名单或 `@TenantTx()`。

## 文件索引

| 文件 | 职责 |
| --- | --- |
| `prisma.service.ts` | 连接数据库（driver adapter），模块销毁时断开 |
| `prisma.module.ts` | `@Global()` 模块，导出 `PrismaService` |

## 使用规则

- 业务 Repository / Service 直接注入 `PrismaService` 查询
- 需要事务时用 `prisma.$transaction()`；不要为了隔离再加事务包装
- 全局表与业务表没有区别，按领域建 Repository
- 部署隔离靠「一个部署一套数据库」，不是 SQL 条件

## 模型约定

- 表结构规范见 `docs/guides/database-conventions.md`
- 修改模型后走 `db:migrate`，禁止 `db push` 用于正式开发
- 审计表 append-only：只提供写接口，不提供更新 / 删除

## 同步要求

新增业务表时：

1. 按 `docs/guides/database-conventions.md` 加 `id` / `createdAt` / `updatedAt`
2. 在对应领域的 `repositories/` 写查询，不要堆在 Service
3. 不添加 `tenantId` / RLS；如果确实要多租户，应作为独立产品或独立模板重新设计
