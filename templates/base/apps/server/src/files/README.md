# files

## 职责

租户文件上传、列表、下载、删除。元数据存 PostgreSQL（`files`，RLS 隔离），内容通过 `FileStorage` 接口保存，默认本地磁盘。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `files.module.ts` | 模块装配；租户文件控制器 + `UploadModule` |
| `files.controller.ts` | `/t/:tenantId/files` 列表 / 上传 / 下载 / 删除 |
| `files.service.ts` | 租户文件元数据：写 `files` 表、映射 DTO、删除后清理内容 |
| `files.types.ts` | `UploadFile`：multer memory storage 的最小形状 |
| `dto/` | 查询与响应 DTO |
| `repositories/files.repository.ts` | Prisma 分页、类型筛选、按租户查询 |
| `storage/` | 存储抽象与本地磁盘驱动（`FileStorageModule`） |
| `upload/` | 统一上传流水线：大小 / MIME / 文件头 / checksum / key 生成 |

## 接口

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/t/:tenantId/files` | `file:read` | 分页 + 文件名搜索 + `category=image/document/other` |
| POST | `/t/:tenantId/files` | `file:write` | multipart，字段名 `file`；30 次/分钟 |
| GET | `/t/:tenantId/files/:id/content` | `file:read` | 下载；强制 `attachment` + `nosniff` |
| DELETE | `/t/:tenantId/files/:id` | `file:write` | 删除元数据与存储内容 |

## 约束

- 所有查询走 `@TenantTx()`，`files` 已启用 RLS；不要用 `prisma.scoped` 查该表
- storage key 只由服务端生成（`tenantId/年/月/uuid`），不拼接用户文件名
- 默认允许图片、PDF、文本、Office、ZIP；拒绝 HTML / SVG，避免存储型 XSS
- 单文件上限由 `FILES_MAX_SIZE_MB` 控制（默认 20），目录由 `FILES_DIR` 控制
- 上传元数据失败时会回收刚写入的内容；删除时存储清理失败只记 warn，不阻塞接口

## 存储位置

| 环境 | 内容路径 | 元数据 |
| --- | --- | --- |
| 本地开发 | `apps/server/storage/files`（`FILES_DIR=./storage/files`，相对 server 进程 cwd） | PostgreSQL `files` 表 |
| 生产容器 | `/app/storage/files`，挂载 Docker 卷 `starter-prod-files` | PostgreSQL `files` 表 |

- 磁盘上的对象 key 形如 `tenantId/年/月/uuid`，不包含原始文件名
- 用户头像 / 背景存放在同一根目录下的 `users/{userId}/{kind}/uuid`，由 `users/assets` 管理
- 原始文件名、MIME、大小、SHA-256、上传人存在 `files` 表
- 下载必须走鉴权接口 `/t/:tenantId/files/:id/content`，没有公开静态文件 URL
- 换 S3 / OSS 时实现新的 `FileStorage` 并替换 `files.module.ts` 的 provider，数据库与接口不变

## 同步要求

- 新增 MIME 类型：同步 `files.service.ts` 的 `ALLOWED_MIME_TYPES` 与管理端上传 `accept`
- 新增分类：同步 `dto/query-files.dto.ts`、`repositories/files.repository.ts` 与管理端筛选项
- 改接口 / DTO 后运行 `pnpm api:generate`，并更新 `test/files-e2e.mjs`
