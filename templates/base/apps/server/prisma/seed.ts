import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PasswordHasher } from "@nestjs/authentication";
import { resolve } from "node:path";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { DEFAULT_TENANT_ID } from "../../../packages/shared/src/index";
import { ensureTenantRoles } from "../src/tenants/provisioning/ensure-roles";

/**
 * seed 只负责初始业务数据（默认租户/角色/权限点/套餐），不负责表结构，也不负责已有数据演进。
 * 结构变更走 prisma migrate；已有数据变更（如权限点 code 调整）走显式数据迁移。
 * upsert 的 update 只覆盖展示字段，不覆盖 code / isSystem 等标识或控制字段。
 */

// 从项目根加载 .env（本文件在 apps/server/prisma/，根在上三级），保证从任意子目录运行都能连库
config({ path: resolve(__dirname, "../../../.env") });

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
  }),
});


// 默认租户 slug。单租户部署只建这一个租户；多对多关系下用户通过 UserTenant 关联进来。
const DEFAULT_TENANT_SLUG = "default";

// 严格模式：平台超管只负责平台，不属于任何租户。
const PLATFORM_ADMIN = {
  authSubject: "seed-platform-admin",
  email: process.env.SEED_USER_EMAIL ?? "admin@example.com",
  displayName: process.env.SEED_USER_DISPLAY_NAME ?? "系统管理员",
  password: process.env.SEED_USER_PASSWORD ?? "seed_pwd_2026",
} as const;

// 默认租户管理员：单独账号，负责默认租户内的业务。
const TENANT_ADMIN = {
  authSubject: "seed-tenant-admin",
  email: process.env.SEED_TENANT_ADMIN_EMAIL ?? "tenantadmin@example.com",
  displayName: process.env.SEED_TENANT_ADMIN_DISPLAY_NAME ?? "租户管理员",
  password:
    process.env.SEED_TENANT_ADMIN_PASSWORD ??
    process.env.SEED_USER_PASSWORD ??
    "seed_pwd_2026",
} as const;

// 内置角色 + 权限模板见 src/tenants/provisioning/role-templates.ts，seed 与新建租户共用。

const PLANS = [
  { code: "free", name: "免费版", description: "基础功能" },
  { code: "pro", name: "专业版", description: "全部功能" },
] as const;

/**
 * `prisma migrate reset` 会 DROP/CREATE public schema，运行时账号的 USAGE 会丢失；
 * 之后 seed / 应用都会 permission denied for schema public。用迁移账号补授权（幂等）。
 */
async function ensureRuntimeSchemaUsage() {
  const adminUrl = process.env.MIGRATE_DATABASE_URL;
  if (!adminUrl) return;

  const role = new URL(process.env.DATABASE_URL!).username;
  const quoted = `"${role.replace(/"/g, '""')}"`;
  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: adminUrl }),
  });
  try {
    // migrate reset 会重建 schema，init-db.sql 不会再跑；这里把运行时账号的权限补齐
    await admin.$executeRawUnsafe(
      `GRANT USAGE ON SCHEMA public TO ${quoted}`,
    );
    await admin.$executeRawUnsafe(
      `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${quoted}`,
    );
    await admin.$executeRawUnsafe(
      `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${quoted}`,
    );
    await admin.$executeRawUnsafe(
      `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${quoted}`,
    );
    await admin.$executeRawUnsafe(
      `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${quoted}`,
    );
  } finally {
    await admin.$disconnect();
  }
}

type SeedUserSpec = {
  authSubject: string;
  email: string;
  displayName: string;
  password: string;
};

async function ensureUser(
  tx: Prisma.TransactionClient,
  spec: SeedUserSpec,
  hasher: PasswordHasher,
) {
  const existing = await tx.user.findUnique({
    where: { email: spec.email },
    select: { passwordHash: true },
  });
  // seed 幂等 ≠ 回滚密码：已有账号保留原密码哈希，避免每次启动重跑 scrypt
  const passwordHash =
    existing?.passwordHash ?? (await hasher.hash(spec.password));

  return tx.user.upsert({
    where: { email: spec.email },
    update: { displayName: spec.displayName },
    create: {
      authSubject: spec.authSubject,
      email: spec.email,
      displayName: spec.displayName,
      passwordHash,
    },
    select: { id: true },
  });
}

async function removeTenantMembership(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
): Promise<void> {
  const roles = await tx.role.findMany({
    where: { tenantId },
    select: { id: true },
  });
  await tx.userRole.deleteMany({
    where: { userId, roleId: { in: roles.map((role) => role.id) } },
  });
  await tx.userTenant.deleteMany({ where: { userId, tenantId } });
}

async function main() {
  await ensureRuntimeSchemaUsage();
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${DEFAULT_TENANT_ID}, true)`;
      // 默认租户
      const tenant = await tx.tenant.upsert({
        where: { id: DEFAULT_TENANT_ID },
        update: { deletedAt: null },
        create: { id: DEFAULT_TENANT_ID, slug: DEFAULT_TENANT_SLUG, name: "默认租户" },
      });

      // 权限点 + 内置角色（与新建租户共用模板）
      const { adminRoleId } = await ensureTenantRoles(tx, tenant.id);

      const hasher = new PasswordHasher();

      // 平台超管：只负责平台，不属于任何租户
      const platformUser = await ensureUser(tx, PLATFORM_ADMIN, hasher);
      await removeTenantMembership(tx, tenant.id, platformUser.id);
      await tx.platformAdmin.upsert({
        where: { userId: platformUser.id },
        update: { level: "super" },
        create: { userId: platformUser.id, level: "super" },
      });

      // 默认租户管理员：独立账号，负责默认租户业务
      const tenantAdmin = await ensureUser(tx, TENANT_ADMIN, hasher);
      await tx.platformAdmin.deleteMany({ where: { userId: tenantAdmin.id } });
      await tx.userTenant.upsert({
        where: {
          userId_tenantId: { userId: tenantAdmin.id, tenantId: tenant.id },
        },
        update: { status: "active" },
        create: { userId: tenantAdmin.id, tenantId: tenant.id, status: "active" },
      });
      if (adminRoleId) {
        await tx.userRole.upsert({
          where: {
            userId_roleId: { userId: tenantAdmin.id, roleId: adminRoleId },
          },
          update: {},
          create: { userId: tenantAdmin.id, roleId: adminRoleId },
        });
      }

      // 套餐
      for (const p of PLANS) {
        await tx.plan.upsert({
          where: { code: p.code },
          update: { name: p.name, description: p.description },
          create: { code: p.code, name: p.name, description: p.description },
        });
      }

    },
    { maxWait: 5_000, timeout: 30_000 },
  );
  console.log(
    "seed 完成：默认租户、内置角色、权限点、套餐、平台超管与默认租户管理员已就绪",
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
