# 移动端参考采集记录

> 记录来源、筛选口径和已收录内容，避免下次重复挖。
> Notion 存档：https://app.notion.com/p/4278bb8fb60f817d8d6ad5e233647434

## 2026-11-30 · Dribbble + Behance

**工具**：ego-browser 打开搜索页，滚动 2 屏，抓 `a[href*="/shots/"]` 的标题与缩略图；选中后逐页取 `og:image` 存本地。

**第一批关键词**

`makeup app` `beauty app` `salon app` `booking app` `skincare app` `cosmetics app` `appointment app` `beauty booking` `makeup artist app` `ecommerce app`

**第二批关键词**

`makeup artist booking` `bridal makeup` `glam app` `lash app` `brow app` `nail booking` `spa booking` `hair salon app` `beauty appointment` `cosmetics shop` `luxury beauty app` `makeup studio` `beauty ecommerce` `skincare ecommerce` `booking app ui`

**排除口径**

`logo` `branding` `business card` `website` `landing page` `dashboard`
`doctor` `medical` `travel` `flight` `hotel` `restaurant` `real estate`
`fitness` `gym` `yoga` `barber` `event` `movie` `game` `education`
`template` `mockup` `poster` `packaging` `perfume` `icon` `font`

只保留标题同时命中「美业词」+「app/mobile/ios」的 Shot。

**Behance 关键词**

`beauty app` `makeup app` `beauty booking app` `salon booking app` `makeup artist app`

只留带有手机界面的完整项目，去掉 logo、品牌手册、纯网页。

## 已收录

### 第一批 16

LumiBook · Blushé · VIVA · Book Beauty
Nail Studio · StyleHub
Beauty Booking · Kept · Luxury Pastel
Dorie · Glow · Artist Finder · Salon Booking
Appointment Calendar · Beauty Products · Beauty Shopping

### 第二批 8

Client & Schedule（化妆师管理端）· Luna Nail Studio · Book a Calm Hour · Skin Tones
Bento Spa · Soft UI（青柠）· Glow（米色衬线）· Lurred（预约成功页）

### 第三批 6（Behance）

Bridal Makeup Artist · Makeup Match · Blushora · BeautiLink · Beauty Nest · Makeup Artist Appointment

### 第四批 3（流程细节）

Payment & Profile · Salon Booking Flow · Beauty & Hair Salon（服务详情 → 选人 → 汇总）

合计 33 个，参考板 `index.html`，Notion 存档：https://app.notion.com/p/4278bb8fb60f817d8d6ad5e233647434

## 其他渠道评估

- **小红书**：搜索能出结果，但多是文字笔记和求推荐，不是界面稿。更适合看「客户在担心什么」，不适合做视觉参考。
- **Pinterest**：结果被登录墙限制，图少且不可靠，暂不作为主要来源。
- **Behance**：项目完整、有设计说明，是 Dribbble 之外最值得补的渠道。

排查后未收录：`BeautyBlendr`、`Hair Salon Booking`、`Vassa` 等，版式和已有卡片重复。

## 真实产品

- Fresha（Mobbin，295 屏）：https://mobbin.com/apps/fresha-ios-c5638da9-f119-4c98-adc0-f5b1b2d65f88/ec0ed3aa-49bc-4c21-bec8-22d78b7cae50/screens
- Booksy（Mobbin，223 屏）：https://mobbin.com/apps/booksy-ios-7fa050fb-52fd-4764-93e3-0162533ec143/e36f3a8b-4690-40ae-9d23-8b2ec67674df/screens
- 只看流程：选服务 → 选时间 → 确认 → 支付 → 成功页，两家的信息层级可以直接对照。

## 下次可挖

- Mobbin：真实上线 App，能看完整流程（需登录）
- Pinterest：`makeup artist app ui`，找实拍风格板
- 小红书：搜「化妆师 预约 小程序」，看国内真实在用的界面
- Awwwards / Godly：只看品牌站和动效，不看后台

## 目录

```
references/apps/
  index.html      参考板（可直接用浏览器打开）
  shots/          本地截图，1000px 宽 jpg
  LOG.md          本文件
```
