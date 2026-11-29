# 智能体工作约定

跨需求复用的工作规则集中在这里，按类别组织。一次性环境问题见 [踩坑记录](pitfalls.md)，需求交付流程见 [产品交付流水线](../../skills/flows/product-pipeline/SKILL.md)，具体工程的硬规则见各项目 `AGENTS.md`。

## 1. 信息获取与结论判定

### 1.1 一手来源优先

查技术用法时，优先查**所用库/框架的官方文档与配置字段表**，而不是上层框架的封装文档——后者往往只覆盖主流路径。典型例子：NestJS 官网的 Prisma 章节是 ESM + SQLite 语境，通篇没写 CommonJS 的 `moduleFormat` 选项，只看它就会漏配。

### 1.2 下「不可行」结论前多方交叉验证

判定「做不了 / 不支持 / 不可行」之前，按顺序做三件事：

1. 查一手文档：官方参考手册、配置字段表，不用二手转述。
2. 交叉验证一个独立来源：GitHub issue/discussion、官方示例仓库、另一份官方文档。
3. PoC 失败先排查「是不是漏配了选项」，不要把「默认配置跑不通」等同于「方案不可行」。

背景是踩坑记录 #19：只查 NestJS 二手文档 + 默认配置 PoC 报错，就误判「Prisma 7 不能按官网升级」，实际显式 `moduleFormat = "cjs"` 即可。AI 尤其容易犯这个错——一次报错看起来就是铁证。

### 1.3 用官方脚手架，不手写配置

新建项目或引入框架时，先跑官方脚手架（`create-vite` / `create-next-app` / `nest new`）拿到当前正确的模板，再往 monorepo 规范上改。经验会过时，例如 TS 7 移除了 compiler API 导致 Nest CLI 跑不了。

### 1.4 设计任务的通用原则

- **OpenDesign MCP 已从全局移除**（其生成流水线多次因余额不足 / 首 token 超时失败，见踩坑记录 #24）。现在做设计用 Penpot（PM 线稿 / 设计稿转代码，见 `skills/tools/penpot/SKILL.md`）或直接写代码 artifact，不再依赖 OpenDesign。
- **不要凭审美写设计**：动手前先读对应设计系统的规范（如 Penpot 的设计系统、项目已有的视觉约定），按其字体/配色/圆角/阴影/网格/容器宽度约束来写。跳过这步等于只剩拍脑袋。
- **失败一次就换路**：任何生成工具失败一次就立即切换到直接写文件或其它工具，不要反复重试 burn 时间；工具连接失败时按已记录的规范要点执行，不要卡在连接上。

## 2. 技术引入与版本升级

- 引入框架/工具、升级版本前，先查官网当前最新用法与版本要求，不靠记忆。
- 显式锁版本，避免 `latest` 指向 pre-release——Prisma 的 `latest` 已指向 8.0.0-rc，必须显式装 `@7`。
- 用完一手文档后按第 1.2 节交叉验证，再下结论。

## 3. 模板与规范同步

`templates/base` 里新增或变更的技术与约定（Prisma、RBAC、OIDC、Docker、数据库选型等），必须同步反映到 `agents/` 与 `skills/standards/`。两者是一体的，不能只改模板不改规范。

## 4. 开发环境与服务

- 本地依赖服务用项目自带 `docker-compose.yml`，不用全局容器（见各项目 `AGENTS.md`）。
- 模板项目根目录 `pnpm dev` 一键起全部应用，并自动打开开发导航页 `http://localhost:47100/starter/api/dev`（只探测端口/状态，生产 404）；Penpot/MCP 为仓库级独立服务，不在 `pnpm dev` 内启动。
- 日志与 traceId 统一由 server 的 `src/logging/` 处理：所有响应头带 `X-Trace-Id` / `traceparent`，错误体带 `traceId`；规范见 [`logging-and-tracing.md`](logging-and-tracing.md)。
- 单独调试某一端用 `pnpm dev:server` 等，需要时用一次探活确认，不要反复轮询。
- 改配置后用 `/reload`；全局 `agents/` 目录首次新建需 `opencode service restart` 一次。

## 5. 数据库迁移

结构变更走 Prisma Migrate，不再用 `db push` 直接同步。字段规范（id / 时间戳 / timestamptz / 软删除）见 [`database-conventions.md`](database-conventions.md)。

| 场景 | 命令 |
| --- | --- |
| 改 schema 后生成迁移 | `pnpm --filter @starter/server db:migrate -- --name <语义名>` |
| 部署 / CI 应用迁移 | `pnpm --filter @starter/server db:deploy`（幂等） |
| 写初始数据 | `pnpm --filter @starter/server db:seed`（幂等 upsert） |
| 一次性原型验证 | `prisma:push`（仅限临时，禁止生产） |

边界：

- `migrate` 管表结构（DDL），`seed` 只管初始业务数据，各自独立
- 迁移 SQL 入库即代码，必须 review；已应用迁移禁止手改，修正走新迁移
- 生产禁止 `db push`；回滚写反向迁移，不靠 push 抹平
- seed 的 `update` 只覆盖展示字段，不覆盖 `code` / `isSystem` 等标识或控制字段
- 权限点 `code` 是不可变标识，变更走「新增 → 废弃 → 数据迁移」
- 新租户的角色初始化不放 seed，放租户创建业务逻辑

## 6. 前端样式与组件库

| 端 | 样式方案 |
| --- | --- |
| `apps/admin` 管理端 | Mantine 组件 + Tailwind 布局微调 |
| `apps/client` / `apps/portal` | 仅 Tailwind 原子类，不引入第三方 UI 组件库 |

- Mantine 负责交互控件（表单、表格、弹窗、通知、日期、Combobox），Tailwind 负责布局、间距、栅格，通过 `className` 传入
- 用 `tailwind-preset-mantine` 对齐主题变量与 layer 顺序，不靠 `!important` 压样式
- 只装按需包（`@mantine/core` + `@mantine/hooks`），扩展包按需加
- 组件写法统一 `export const Comp = () => {}`，不受组件库影响
- 不启用深色模式（Mantine 开箱支持，按需再开）
- 查 Mantine 最新用法优先用 `mantine` MCP（`npx -y @mantine/mcp-server`）或 `https://mantine.dev/llms.txt`——官方随版本更新，不靠记忆；管理端菜单等布局优先复用 ui.mantine.dev 的现成组件（MIT），不重复手写
- **先检索再开发**：新增页面前先看 `apps/admin/src/components`（DataTable / PageShell / UserMenu / Brand / AdminScrollArea 等）与现有 feature；能复用就复用，不重复造轮子。
- **数据表格统一用 `components/DataTable`，默认服务端模式**：用 `queryOptions` 让搜索/筛选/排序/分页走后端，业务用 `setData` + `setTotal` 回填；`data` 客户端模式仅用于 mock / 小数据。不要手写 Mantine `Table` + `Pagination`。`queryOptions` 必须用 `useCallback` 稳定引用，否则会无限请求。
- **背景色**：admin 页面级背景在 `src/index.css` 的 `body` 上统一设为 `gray-0` / `dark-8`；侧栏组件自己用白色 / `dark-6`，与页面背景区分。不要只在内容区局部设背景。
- **布局模式切换**：状态由 `AdminLayout` 持有，经纯 `components/LayoutMode` Provider 暴露；用户面板用 `useOptionalLayoutMode()` 切换，不再保留调试用的浮动按钮。
- **设计工具 Penpot**：服务独立在仓库 `tools/penpot/docker-compose.yml`（`start.ps1` 启动），不随模板 compose 启动；MCP 统一用**本地模式**：`tools/penpot/start-mcp.ps1` 或 `npx -y @penpot/mcp@2.17.0`（监听 4400/4401/4402，全机一个实例），全局 `opencode.json` 指向 `http://localhost:4401/mcp`，浏览器用 **Plugins → Load from URL → `http://localhost:4400/manifest.json`** 加载插件。**不需要 key、不写 token 进仓库**；作用于当前焦点页、写操作先确认（详见 `skills/tools/penpot/SKILL.md` 与 `tools/penpot/README.md`）。其他项目可用 `tools/penpot/install-skill.ps1` 安装 skill。
- **交互光标**：admin 入口用 `createTheme({ cursorType: "pointer" })` 传给 `MantineProvider`——Mantine 9 默认 `cursorType: "default"`，不设置的话 Button / Checkbox / Pagination 等交互元素鼠标悬停都不是小手（见踩坑 #26）。
- **滚动容器**：admin 内所有可滚动区域统一用 `components/AdminScrollArea`（封装 Mantine `ScrollArea`，保持默认配置），不要用原生 `overflow: auto` 或 `type="native"`；Mantine 自定义滚动条是覆盖层、不占布局宽度，不会出现原生滚动条出现/消失时的页面跳动。也不需要 `offsetScrollbars`——它只用于内容会被滚动条盖住的场景。
- 模板项目已在 `.opencode/opencode.json` 配好 `mantine` MCP，生成的新项目自动带
- Mantine 官方 agent skills（`mantine-form` / `mantine-combobox` / `mantine-custom-components`）装在用户全局 `~/.agents/skills`，安装命令：`npx skills add https://github.com/mantinedev/skills --skill <name> -g -y`。**skills 不随项目走**，换机器 / 新环境需重装；MCP 配置随模板项目走。不要把这些第三方 skills 复制进仓库 `skills/`（官方随版本更新，复制会滞后）

## 7. 文件与目录命名规范

**总原则：延用各生态/框架的惯例，不在同一场景内混用风格。** 不追求全项目单一风格——框架绑定的命名（Next 路由、Nest 后缀）改了会坏或违背工具约定，收益低于代价。

| 场景 | 规则 | 示例 |
| --- | --- | --- |
| NestJS 后端文件 | 小写连字符 + 点分隔角色后缀 | `app.module.ts`、`jwt-auth.provider.ts`、`users.repository.ts`、`tenant-context.util.ts`、`order.policy.ts` |
| 纯类型定义 | `<name>.types.ts` | `user.types.ts` |
| React 组件 | PascalCase，文件名 = 组件名 | `AdminLayout.tsx`、`DashboardPage.tsx` |
| CSS Modules | 与组件同名 + `.module.css` | `HeaderMegaMenu.module.css` |
| Next.js 路由文件 | 框架保留名，**不可改** | `page.tsx`、`layout.tsx`、`route.ts` |
| TanStack Router 路由 | 小写，路由路径即文件名 | `routes/dashboard.tsx`、`routes/__root.tsx` |
| 工具生成文件 | `*.gen.ts`，**不可手改/改名** | `routeTree.gen.ts` |
| Prisma | 框架固定名 | `schema.prisma`、`models/*.prisma`、`migration.sql` |
| 配置 / 脚本 / 文档 | kebab-case 或框架固定名 | `docker-compose.yml`、`pnpm-workspace.yaml`、`init-db.sql`、`credentials.md` |
| 需求代号目录 | `YYYYMMDD-kebab-case` | `20261124-admin-mantine/` |

**新增文件时**：先看同目录已有文件的风格，跟随它；没有同目录就查上表。禁止出现小驼峰文件名（如 `usersRepository.ts`）或在 React 里用 kebab-case 组件名（如 `dashboard-page.tsx`）。现有文件若不符合，按上表改名并同步所有 import。

### admin 目录结构（TanStack Router + Mantine）

**先分类再建文件**：业务页面放 `features/`，跨业务 UI 放 `components/`，路由声明放 `routes/`，服务端状态放 `query/`，客户端状态放 `stores/`，认证/API/Context 等基础设施放 `lib/`。没有合适分类时新建目录并补 `README.md`，禁止把不同职责的文件堆进 `lib/`、`utils/` 或 `src/` 根目录。

```
apps/admin/src/
├── main.tsx / index.css / routeTree.gen.ts（生成，勿改）
├── routes/                  # 文件路由：只放 createFileRoute 声明（约 5 行），指向 features 的页面组件
│   ├── __root.tsx / index.tsx（工作台，默认页）/ settings.tsx
│   └── access/{users,roles,tenants,permissions}.tsx   # 目录结构=URL：/access/users
├── features/                # 按业务领域组织，页面/组件都文件夹化
│   ├── dashboard/DashboardPage/{index.tsx, DashboardPage.tsx, DashboardContent.tsx}
│   ├── access/users/{index.tsx, UsersPage.tsx, UsersContent.tsx}（roles/tenants/permissions 同）
│   └── settings/SettingsPage/{index.tsx, SettingsPage.tsx, SettingsContent.tsx}
├── components/              # 通用组件 + 布局，全部文件夹化 + index.tsx barrel
│   ├── PageShell/{index.tsx, PageShell.tsx, PageShell.module.css, types.ts}
│   ├── PlaceholderContent/{index.tsx, PlaceholderContent.tsx}
│   ├── AdminLayout/{index.tsx, AdminLayout.tsx}
│   └── header/HeaderMegaMenu、navbar/{DoubleNavbar,NavbarNested}（三种菜单模式，各含 index.tsx + tsx + css）
├── query/                   # TanStack Query：QueryClient、Query Key、跨页面 query hooks
│   ├── client.ts / keys.ts
│   └── README.md
├── stores/                  # Zustand：当前租户、布局等纯客户端状态
│   ├── tenant-store.ts / layout-store.ts
│   └── README.md
└── lib/                     # 认证、API 客户端、Context Provider、纯工具
    ├── auth.ts / api-client.ts / api-error.ts
    ├── me.tsx / permissions.tsx / tenant.tsx
    └── navigation.ts
```

- **状态分类**：服务端数据（`/me`、租户列表、权限、列表/详情）用 `query/`；客户端状态（当前租户、布局、Modal/侧栏开关）用 `stores/`；不要把接口数据复制进 Zustand，也不要把 Query 当表单/UI 状态。
- **query key 带租户**：租户业务数据的 key 必须包含 `tenantId`，例如 `["tenant", tenantId, "members"]`；切换租户后 key 自动变化，避免串租户。
- **routes 与页面分离**：route 文件只声明路由并指向 features 里的页面，页面实现不写在 route 里。
- **路由目录 = URL**：`routes/access/users.tsx` → `/access/users`；改路由文件路径后必须同步改导航组件里的 `to`/`link`，并**先跑一次 `pnpm --filter @starter/admin build`（或 dev）重新生成 `routeTree.gen.ts`，再跑 typecheck**（否则 typecheck 用旧 routeTree 会报错）。
- **组件/页面文件夹化 + barrel**：每个组件和页面都是目录，内含 `index.tsx`（**只 re-export，不写业务逻辑**）+ 实现文件 + 可选的 `*.module.css` / `types.ts` / `enums.ts` / `functions.ts` / `common/`。外部统一从目录导入（`import { X } from "./X"`），不引用内部文件名。组件目录允许 `index.tsx`（导出 JSX 组件）。
- **server 内部不用 barrel**：`apps/server` 直接引用具体文件（`from "./tenants.service"`），避免循环依赖与启动顺序问题（`tracing.ts` 必须在 `main.ts` 第一行加载）；对外包（`packages/shared` / `packages/api`）保留包入口。详见 `templates/base/AGENTS.md` 的「模块导入约定」。
- **页面 = 壳 + 内容**：`XxxPage` 只负责用 `<PageShell title description actions>` 包一层，`XxxContent` 放可复用业务 UI（表格/表单/API 调用），不含页面级标题。内容组件可被其它页面/弹窗复用。`PageShell` 统一布局，`PlaceholderContent` 只是它的一种内容实现（占位）。
- **路径别名**：Vite 前端（admin/client）统一 `@/*` → `./src/*`。**双配置**：tsconfig `paths` 负责类型检查 + `vite.config.ts` 的 `resolve.alias` 负责运行时解析（Vite 8 官方推荐，不用 `resolve.tsconfigPaths`）。跨目录引用用 `@/components/X`、`@/features/X`；同目录 barrel 内部与 css 相对路径保持 `./X`。**TS 7 已移除 `baseUrl`**，只用 `paths` 即可（见踩坑记录 #23）。

## 8. 发布与文档入口

- 需求交付物按 `docs/deliverables/<slug>/` 组织。PM 阶段产出三件套：`01-prd.md`（做什么）+ `01-wireframe.md`（页面上显示什么）+ `01-interaction.md`（页面怎么联动）。线稿与交互稿用 Markdown 结构描述 + Mermaid 图，不做精细视觉。
- 三件套产出后必须按 `prd` skill 的「产出后交叉自检」逐条核对：编号闭环、页面闭环、状态唯一、状态机闭合、Mermaid 可渲染、中文一致、规则有落点。**修完再交付**，不要等使用者指出矛盾。
- 发版手动流程与 npm 包结构：[README.md](../../README.md) 的「创建新项目」「发布 CLI」章节。
- 全局偏好（pwsh、代理、mise 等）：`~/.config/opencode/AGENTS.md`。

## 9. 目录导航优先（README 作为导航层）

- 每个源码模块目录、`docs` 分类目录、需求 slug 目录必须有 `README.md`，固定四段：**职责 / 文件索引 / 关联 / 同步要求**。只写结构、关系与"读哪个"，不复制实现细节、函数签名或字段清单——那些会随代码腐烂。
- **工作顺序**：进入陌生目录先读该目录的 `README.md` → 按职责和关联筛出相关文件、列出候选 → 再读具体文件形成结论。**结论必须以具体文件为准，README 只用来决定"读哪些"**，不得只凭目录说明下判断。
- 改动了文件清单、职责或关联，必须同步更新该目录的 `README.md`；qa 回归时把"目录说明与实际文件一致"作为一条检查项。
- 例外：`docs/reference/scaffolds/{nest,next,vite}` 是官方原样配置，由 `reference/README.md` 统一说明，不单独加；生成物目录（`dist/`、`.next/`）与框架保留目录不适用。

## 10. 配置文件的注释与脚本声明

- **严格 JSON 不支持注释**：`package.json` 用 `JSON.parse` 解析，写 `//` 会直接报错。硬规则不要靠 JSON 注释承载——注释会腐烂，agent 也不一定读到。
- **`package.json` 的 `scripts` 只做纯声明**：一行调用即可。复杂逻辑抽到 `scripts/<语义名>.ps1` / `.mjs`，说明写在脚本头部注释（如 `scripts/sync.ps1`、`scripts/new.ps1`）。
- **人类可读的命令说明写进 README 表格**（如 `templates/base/README.md` 的「命令」表）。agent 查命令用途时读 README，不依赖 JSON 里的注释。
- **`"//"` 伪注释 key 是权宜之计，不作为规范**：npm 会忽略未知 key 所以能跑，但格式化工具可能重排、linter 可能警告，不要用它承载重要规则。
- **支持 JSONC 的配置可以直接写注释**：`tsconfig.json` 原生支持；OpenCode 配置需要注释时改用 `opencode.jsonc`。`package.json` 不行，别试。
