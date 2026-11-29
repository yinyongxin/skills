# auth/tokens

## 职责

刷新令牌持久化。实现官方 `@nestjs/authentication` 的 `RefreshTokenStore`，表为 `refresh_token_families` + `refresh_tokens`。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `prisma-refresh-token.store.ts` | 读写 / 轮换 / 族撤销 / 用户全撤销 |

## 约束

- token id 是 SHA-256，不是 uuid；不要改成业务 id
- `markRefreshTokenUsed` 必须保持条件更新（`WHERE id = ? AND used_at IS NULL`），并发下只有一个请求能成功，其余按重放处理
- 族撤销记在 `refresh_token_families.revoked_at`，不要只标记当前 token；撤销后新落库的 token 也依赖族状态失效
- 查询走 `prisma.scoped`，两个表已加入 `GLOBAL_MODELS`
- 过期族在写入时顺带清理；不要用定时全表扫描替代索引
