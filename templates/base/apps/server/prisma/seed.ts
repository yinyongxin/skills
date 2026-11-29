import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PasswordHasher } from "@nestjs/authentication";
import { resolve } from "node:path";
import { PrismaClient, type Prisma } from "../src/generated/prisma/client";
import { PERMISSIONS, ROLES } from "../../../packages/shared/src/index";

/**
 * seed 只负责初始业务数据（权限点 / 角色 / 管理员），不负责表结构。
 * 单租户部署：一个部署一个组织，不再创建租户或成员关系。
 */

// 从项目根加载 .env（本文件在 apps/server/prisma/，根在上三级）
config({ path: resolve(__dirname, "../../../.env") });

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
  }),
});

const ADMIN = {
  authSubject: "seed-admin",
  email: process.env.SEED_USER_EMAIL ?? "admin@example.com",
  displayName: process.env.SEED_USER_DISPLAY_NAME ?? "系统管理员",
  password: process.env.SEED_USER_PASSWORD ?? "seed_pwd_2026",
} as const;

const PERMISSION_DEFS = [
  { code: PERMISSIONS.userRead, name: "查看成员" },
  { code: PERMISSIONS.userWrite, name: "管理成员" },
  { code: PERMISSIONS.roleRead, name: "查看角色" },
  { code: PERMISSIONS.roleWrite, name: "管理角色" },
  { code: PERMISSIONS.fileRead, name: "查看文件" },
  { code: PERMISSIONS.fileWrite, name: "上传/删除文件" },
  { code: PERMISSIONS.knowledgeRead, name: "查看知识库" },
  { code: PERMISSIONS.knowledgeWrite, name: "管理知识库" },
  { code: PERMISSIONS.replayRead, name: "查看动线回放" },
  { code: PERMISSIONS.replayWrite, name: "管理动线回放" },
  { code: PERMISSIONS.auditRead, name: "查看审计日志" },
  { code: PERMISSIONS.logRead, name: "查看运行日志" },
] as const;

const MEMBER_PERMISSIONS = [
  PERMISSIONS.userRead,
  PERMISSIONS.roleRead,
  PERMISSIONS.fileRead,
  PERMISSIONS.knowledgeRead,
  PERMISSIONS.replayRead,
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
    await admin.$executeRawUnsafe(`GRANT USAGE ON SCHEMA public TO ${quoted}`);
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

async function ensureUser(
  tx: Prisma.TransactionClient,
  spec: { authSubject: string; email: string; displayName: string; password: string },
): Promise<{ id: string }> {
  const hasher = new PasswordHasher();
  const existing = await tx.user.findUnique({
    where: { email: spec.email },
    select: { passwordHash: true },
  });
  const passwordHash = existing?.passwordHash ?? (await hasher.hash(spec.password));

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

async function main() {
  await ensureRuntimeSchemaUsage();

  await prisma.$transaction(
    async (tx) => {
      const permissions = new Map<string, string>();
      for (const def of PERMISSION_DEFS) {
        const row = await tx.permission.upsert({
          where: { code: def.code },
          update: { name: def.name },
          create: { code: def.code, name: def.name },
          select: { id: true },
        });
        permissions.set(def.code, row.id);
      }

      const adminRole = await tx.role.upsert({
        where: { code: ROLES.admin },
        update: { name: "管理员", isSystem: true },
        create: { code: ROLES.admin, name: "管理员", isSystem: true },
        select: { id: true },
      });
      const memberRole = await tx.role.upsert({
        where: { code: ROLES.member },
        update: { name: "普通成员", isSystem: true },
        create: { code: ROLES.member, name: "普通成员", isSystem: true },
        select: { id: true },
      });

      await tx.rolePermission.deleteMany({
        where: { roleId: { in: [adminRole.id, memberRole.id] } },
      });
      await tx.rolePermission.createMany({
        data: [
          ...[...permissions.values()].map((permissionId) => ({
            roleId: adminRole.id,
            permissionId,
          })),
          ...MEMBER_PERMISSIONS.map((code) => ({
            roleId: memberRole.id,
            permissionId: permissions.get(code)!,
          })).filter((item) => Boolean(item.permissionId)),
        ],
      });

      const admin = await ensureUser(tx, ADMIN);
      await tx.userRole.deleteMany({ where: { userId: admin.id } });
      await tx.userRole.create({
        data: { userId: admin.id, roleId: adminRole.id },
      });
    },
    { maxWait: 5_000, timeout: 30_000 },
  );

  console.log(
    `seed 完成：权限点、内置角色（${ROLES.admin}/${ROLES.member}）与管理员 ${ADMIN.email} 已就绪`,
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
