# files/upload

## 职责

统一上传流水线：大小 / MIME / 文件头校验、storage key 生成、SHA-256 checksum、写入 `FileStorage`，以及删除时的容错清理。**不写数据库**，元数据由各业务域自己维护。

## 文件索引

| 文件 | 作用 |
| --- | --- |
| `upload.service.ts` | `put` / `get` / `remove`；`UploadPolicy` 定义校验策略 |
| `upload.module.ts` | 注册并导出 `UploadService` |

## 使用方式

```ts
const stored = await this.uploads.put(file, {
  keyPrefix: `tenants/${tenantId}/products/${productId}`,
  policy: {
    label: "商品图片",
    maxBytes: 5 * 1024 * 1024,
    allowedMime: ["image/png", "image/jpeg", "image/webp"],
    detectMime: detectImageMimeType,
  },
});

// 写业务元数据；失败时回收内容
await this.uploads.remove(stored.storageKey, "商品图片");
```

## 约束

- 调用方只传 `keyPrefix`（如 `tenantId/年/月`、`users/{id}/{kind}`），最后一段 uuid 由服务统一生成
- 业务差异全部通过 `UploadPolicy` 表达；不要在业务 Service 里重复大小 / MIME / 清理逻辑
- `remove` 吞掉存储错误只记 warn，避免「元数据已删但接口 500」；真正需要强一致时单独处理
- 图片类上传必须传 `detectMime`（见 `users/assets/image-signature.ts`），防止改扩展名上传 HTML / SVG
- 大文件目前整块读入内存；需要流式上传时在这里扩展，不要各业务各写一套
