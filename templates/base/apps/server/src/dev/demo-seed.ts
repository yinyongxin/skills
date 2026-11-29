import type { PrismaClient } from "../generated/prisma/client";
import { ROLES } from "../shared";
import { PasswordHasher } from "@nestjs/authentication";

export const DEFAULT_DEMO_PASSWORD = "demo_pwd_2026";

export interface DemoSeedResult {
  users: number;
  note: string;
}

const DEMO_USERS = [
  {
    authSubject: "demo-admin",
    email: "demo.admin@example.com",
    displayName: "演示 · 管理员",
    role: ROLES.admin,
  },
  {
    authSubject: "demo-member",
    email: "demo.member@example.com",
    displayName: "演示 · 普通成员",
    role: ROLES.member,
  },
] as const;

/** 开发面板「重置演示账号」：单租户部署，只建管理员/普通成员两个账号 */
export async function seedDemoAccounts(
  prisma: PrismaClient,
  password: string,
): Promise<DemoSeedResult> {
  const hasher = new PasswordHasher();
  const passwordHash = await hasher.hash(password);

  for (const item of DEMO_USERS) {
    const role = await prisma.role.findUnique({
      where: { code: item.role },
      select: { id: true },
    });
    if (!role) {
      throw new Error(`缺少内置角色 ${item.role}，请先运行 db:seed`);
    }

    const user = await prisma.user.upsert({
      where: { email: item.email },
      update: { displayName: item.displayName, status: "active" },
      create: {
        authSubject: item.authSubject,
        email: item.email,
        displayName: item.displayName,
        passwordHash,
        status: "active",
      },
      select: { id: true },
    });

    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: role.id },
    });
  }

  return {
    users: DEMO_USERS.length,
    note: `演示账号密码：${password}`,
  };
}
