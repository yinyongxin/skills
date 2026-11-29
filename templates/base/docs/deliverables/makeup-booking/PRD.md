# 化妆师预约小程序 · MVP PRD

> 单租户部署：一套系统服务一个化妆师/工作室。客户侧是微信小程序，管理侧复用现有 admin。

## 1. 目标

让客户在小程序里完成「看服务 → 咨询 → 选时间 → 付定金 → 下单」，化妆师在管理端确认档期、管理订单和客户。

MVP 不解决多化妆师入驻、分账、评价、会员体系。

## 2. 角色

| 角色 | 入口 | 说明 |
| --- | --- | --- |
| 化妆师 / 助理 | 管理端（现有 admin） | 管理服务、档期、订单、客户、退款 |
| 客户 | 微信小程序 | 浏览、咨询、预约、付定金、查看订单 |

后台账号仍使用现有 `User + Role + Permission`，客户单独存 `Customer`，不混入后台成员。

## 3. MVP 范围

### 客户小程序

- 微信登录（静默 `code2session`，需要手机号时再授权）
- 服务列表 / 详情（图片、价格、时长、定金）
- 可预约时间段
- 提交订单：联系人、手机号、地址、备注
- 微信支付定金
- 我的订单 / 订单详情 / 取消
- 咨询：留手机号+需求，或跳微信客服
- 服务条款 / 隐私政策

### 管理端

- 服务管理（增删改、上下架、图片、价格、定金）
- 档期管理（每周可约时间、临时屏蔽）
- 订单管理（确认、完成、取消、退款）
- 客户列表 / 详情
- 咨询线索
- 收款记录

## 4. 核心流程

```
客户浏览服务
  → 选时间
  → 填联系信息
  → 创建订单（pending_payment，锁定时间段）
  → 微信支付定金
  → 支付回调成功（deposit_paid）
  → 化妆师确认（confirmed）
  → 服务完成（completed）
```

取消：

```
pending_payment --超时/用户取消--> canceled
deposit_paid / confirmed --按规则取消--> canceled + 退款
```

## 5. 业务规则（默认值，待确认）

| 规则 | MVP 默认 |
| --- | --- |
| 定金 | 每个服务固定 `depositCents`，默认总价 30% |
| 尾款 | 线下收取，MVP 不做线上尾款 |
| 预约粒度 | 30 分钟 |
| 服务缓冲 | 每个订单后留 30 分钟，避免赶场 |
| 未支付关单 | 创建后 30 分钟自动取消 |
| 取消退款 | 服务开始 48 小时前全退定金；48 小时内不退；不可抗力由化妆师手动退 |
| 改期 | MVP 不支持自助改期，联系客服/后台处理 |
| 地址 | 客户填写，MVP 不做距离/上门费计算 |
| 咨询 | 留资 + 微信客服，不做 IM |

## 6. 数据模型（第一版）

> 全部金额用「分」，时间存 UTC，展示按 Asia/Shanghai。

```prisma
model Service {
  id           String   @id @default(uuid()) @db.Uuid
  name         String
  description  String?
  durationMin  Int
  priceCents   Int
  depositCents Int
  active       Boolean  @default(true)
  sortOrder    Int      @default(0)
  createdAt    DateTime @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime @default(now()) @updatedAt @db.Timestamptz(3)

  images ServiceImage[]
  orders Order[]
}

model ServiceImage {
  id         String   @id @default(uuid()) @db.Uuid
  serviceId  String   @db.Uuid
  storageKey String   @unique @db.VarChar(255)
  mimeType   String   @db.VarChar(127)
  size       Int
  sortOrder  Int      @default(0)
  createdAt  DateTime @default(now()) @db.Timestamptz(3)
  updatedAt  DateTime @default(now()) @updatedAt @db.Timestamptz(3)
}

model AvailabilityRule {
  id         String   @id @default(uuid()) @db.Uuid
  weekday    Int      // 0=周日 ... 6=周六
  startMinute Int     // 从 00:00 起算
  endMinute   Int
  active     Boolean  @default(true)
}

model BlockedSlot {
  id        String   @id @default(uuid()) @db.Uuid
  startAt   DateTime @db.Timestamptz(3)
  endAt     DateTime @db.Timestamptz(3)
  reason    String?
  createdAt DateTime @default(now()) @db.Timestamptz(3)
}

model Customer {
  id        String   @id @default(uuid()) @db.Uuid
  openId    String   @unique @db.VarChar(64)
  unionId   String?  @db.VarChar(64)
  phone     String?  @db.VarChar(32)
  nickname  String?
  avatarUrl String?
  createdAt DateTime @default(now()) @db.Timestamptz(3)
  updatedAt DateTime @default(now()) @updatedAt @db.Timestamptz(3)

  orders        Order[]
  consultations Consultation[]
}

model Consultation {
  id         String   @id @default(uuid()) @db.Uuid
  customerId String?  @db.Uuid
  name       String
  phone      String
  message    String?
  status     String   @default("new") // new / contacted / closed
  createdAt  DateTime @default(now()) @db.Timestamptz(3)
  updatedAt  DateTime @default(now()) @updatedAt @db.Timestamptz(3)
}

model Order {
  id           String      @id @default(uuid()) @db.Uuid
  customerId   String      @db.Uuid
  serviceId    String      @db.Uuid
  startAt      DateTime    @db.Timestamptz(3)
  endAt        DateTime    @db.Timestamptz(3)
  address      String
  contactName  String
  contactPhone String
  status       OrderStatus @default(pending_payment)
  totalCents   Int
  depositCents Int
  paidCents    Int         @default(0)
  note         String?
  canceledAt   DateTime?   @db.Timestamptz(3)
  createdAt    DateTime    @default(now()) @db.Timestamptz(3)
  updatedAt    DateTime    @default(now()) @updatedAt @db.Timestamptz(3)

  payments Payment[]
  refunds  Refund[]

  @@index([startAt])
  @@index([status, createdAt])
}

enum OrderStatus {
  pending_payment
  deposit_paid
  confirmed
  completed
  canceled
}
```

支付：

```prisma
model Payment {
  id            String        @id @default(uuid()) @db.Uuid
  orderId       String        @db.Uuid
  provider      String        // wechat
  outTradeNo    String        @unique @db.VarChar(64)
  transactionId String?       @unique @db.VarChar(64)
  amountCents   Int
  status        PaymentStatus @default(pending)
  paidAt        DateTime?     @db.Timestamptz(3)
  raw           Json?
  createdAt     DateTime      @default(now()) @db.Timestamptz(3)
  updatedAt     DateTime      @default(now()) @updatedAt @db.Timestamptz(3)
}

enum PaymentStatus {
  pending
  success
  failed
  refunded
}

model Refund {
  id          String       @id @default(uuid()) @db.Uuid
  paymentId   String       @db.Uuid
  outRefundNo String       @unique @db.VarChar(64)
  amountCents Int
  status      RefundStatus @default(pending)
  reason      String?
  createdAt   DateTime     @default(now()) @db.Timestamptz(3)
  updatedAt   DateTime     @default(now()) @updatedAt @db.Timestamptz(3)
}

enum RefundStatus {
  pending
  success
  failed
}
```

## 7. 接口

### 小程序 / 公开

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/mini/auth/wechat` | code 换 openid + 业务 token |
| GET | `/mini/services` | 上架服务列表 |
| GET | `/mini/services/:id` | 服务详情 |
| GET | `/mini/availability?serviceId=&month=` | 可预约时间 |
| POST | `/mini/consultations` | 提交咨询 |
| POST | `/mini/orders` | 创建订单并锁时间 |
| GET | `/mini/orders` | 我的订单 |
| GET | `/mini/orders/:id` | 订单详情 |
| POST | `/mini/orders/:id/pay` | 获取微信 JSAPI 支付参数 |
| POST | `/mini/orders/:id/cancel` | 用户取消 |
| POST | `/payments/wechat/notify` | 微信支付回调（公开、验签、幂等） |

### 管理端（现有 Cookie SSO）

| 方法 | 路径 | 权限 |
| --- | --- | --- |
| GET/POST/PATCH/DELETE | `/services` | `service:read/write` |
| POST/DELETE | `/services/:id/images` | `service:write` |
| GET/PUT | `/availability/rules` | `schedule:read/write` |
| GET/POST/DELETE | `/availability/blocks` | `schedule:read/write` |
| GET | `/orders` | `order:read` |
| GET | `/orders/:id` | `order:read` |
| POST | `/orders/:id/confirm` | `order:write` |
| POST | `/orders/:id/complete` | `order:write` |
| POST | `/orders/:id/cancel` | `order:write` |
| POST | `/orders/:id/refund` | `payment:refund` |
| GET | `/customers` | `customer:read` |
| GET | `/consultations` | `consultation:read` |
| PATCH | `/consultations/:id` | `consultation:write` |

新增权限点：`service:read/write`、`schedule:read/write`、`order:read/write`、`customer:read`、`consultation:read/write`、`payment:refund`。

## 8. 页面

管理端：

- 工作台：今日订单、待确认、待收款
- 服务：列表 + 编辑 + 图片
- 档期：每周规则 + 临时屏蔽
- 订单：列表 + 详情 + 确认/完成/取消/退款
- 客户：列表 + 历史订单
- 咨询：留资列表
- 设置：收款说明、取消政策、客服微信

小程序：

- 首页 / 服务列表
- 服务详情
- 选时间
- 确认订单
- 支付结果
- 我的订单 / 详情
- 咨询 / 联系客服
- 隐私政策

## 9. 支付要点

- 微信支付 API v3，JSAPI 下单；
- 回调必须拿**原始 body** 验签，不能被 JSON parser 提前消费；
- `outTradeNo` 唯一，回调按 `transactionId` / `outTradeNo` 幂等；
- 金额用分，校验回调金额与订单定金一致；
- 未支付 30 分钟关单；
- 退款走独立 Refund 记录，管理端手动触发；
- 支付证书、API v3 key 放密钥管理，不进仓库。

## 10. 验收标准

1. 管理端能创建/上下架服务并上传图片，小程序能看到。
2. 客户微信登录后能选到可预约时间；已被占用的时间不可选。
3. 创建订单后时间段被锁定，30 分钟未支付自动取消。
4. 微信支付定金成功后订单变为 `deposit_paid`，重复回调不重复加钱。
5. 管理端能确认、完成、取消订单；取消按规则退款。
6. 客户能在小程序查看订单状态。
7. 无权限成员不能修改服务/订单/退款。
8. 关键操作写入审计日志。
9. 管理端移动端可用。
10. 服务条款、隐私政策、客服入口可访问。

## 11. 暂不做

- 多化妆师入驻 / 分账
- IM 聊天
- 优惠券、会员卡、评价
- 线上尾款、发票
- 自助改期
- 距离/上门费计算
- 消息订阅（可后补）

## 12. 里程碑

| 周 | 交付 |
| --- | --- |
| 1 | 小程序/支付商户号、域名、staging、PRD 确认 |
| 2 | 服务/档期/订单模型与管理端 |
| 3 | 小程序浏览、选时间、下单（线下定金） |
| 4 | 微信支付、退款、真机验收、提审 |

## 13. 待确认

- 定金固定金额还是比例？
- 取消/退款规则是否按上面的默认值？
- 是否需要上门费/距离限制？
- 尾款线上收还是线下收？
- 一个订单是否只包含一个服务？
- 是否需要客户自助改期？
- 微信支付商户号、小程序主体是否已就绪？
