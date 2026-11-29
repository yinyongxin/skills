# users/assets

## 职责

当前用户的头像与个人背景图：上传 / 替换 / 删除，以及带签名的只读图片读取。元数据在 PostgreSQL `user_assets`（用户级全局表），内容走 `FileStorage`（默认本地磁盘，与租户文件共用目录）。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `user-assets.controller.ts` | `/me/assets/:kind` 上传（PUT）与删除（DELETE） |
| `public-assets.controller.ts` | `/assets/users/:userId/:kind` 签名读取，`@Public()` |
| `user-assets.service.ts` | 校验、存储 key、替换 / 清理、验签读取 |
| `asset-url.service.ts` | HMAC 签名 URL（绑定用户 + 类型 + 版本 + 过期时间） |
| `user-assets.repository.ts` | `user_assets` 按 `userId + kind` 唯一读写 |
| `image-signature.ts` | 文件头识别 PNG / JPEG / WebP，拒绝伪装图片 |
| `dto/user-asset.dto.ts` | 签名参数、响应与类型常量 |

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| PUT | `/me/assets/:kind` | multipart，字段 `file`；`kind` = `avatar` / `background`；上传即替换 |
| DELETE | `/me/assets/:kind` | 删除当前用户的对应资产，恢复默认 |
| GET | `/assets/users/:userId/:kind` | 公开路由，必须带 `v` / `exp` / `sig` 签名参数 |

## 约束

- 只允许 PNG / JPEG / WebP，且文件头必须与声明的 MIME 一致；头像默认 2MB，背景默认 8MB
- 内容不走静态目录：`<img>` 使用 `/me` 返回的签名 URL；换图后 `updatedAt` 变化，旧 URL 立即失效
- 签名密钥默认复用 `JWT_SECRET`，可用 `ASSETS_SIGNING_SECRET` 单独配置
- 存储 key 只由服务端生成：`users/{userId}/{kind}/{uuid}`，不含用户文件名
- `user_assets` 是全局表（无 tenantId），只允许操作当前登录用户自己的记录；已加入 `PrismaService` 的 `GLOBAL_MODELS`
- 替换时先写新内容再 upsert，旧内容异步删除；元数据失败会回收新内容
