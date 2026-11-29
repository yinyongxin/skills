import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { PrismaService } from "../../prisma/prisma.service";

/** 用户对外字段：不含 passwordHash / authSubject */
const USER_SELECT = {
  id: true,
  email: true,
  displayName: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  roles: {
    select: { role: { select: { id: true, code: true, name: true } } },
  },
} satisfies Prisma.UserSelect;

export type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(params: {
    skip: number;
    take: number;
    status?: "active" | "disabled";
    keyword?: string;
  }) {
    const where: Prisma.UserWhereInput = {
      ...(params.status ? { status: params.status } : {}),
      ...(params.keyword
        ? {
            OR: [
              { email: { contains: params.keyword, mode: "insensitive" } },
              { displayName: { contains: params.keyword, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: params.skip,
        take: params.take,
        select: USER_SELECT,
      }),
      this.prisma.user.count({ where }),
    ]);
  }

  findById(id: string): Promise<UserRow | null> {
    return this.prisma.user.findUnique({ where: { id }, select: USER_SELECT });
  }

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true },
    });
  }

  /** 修改密码专用：读取当前哈希（不返回给 Controller） */
  findPasswordHash(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, passwordHash: true },
    });
  }

  /** 当前用户资料 + 角色/权限（/me） */
  async findProfile(userId: string) {
    const row = await this.prisma.user.findFirst({
      where: { id: userId, status: "active" },
      select: {
        id: true,
        email: true,
        displayName: true,
        roles: {
          select: {
            role: {
              select: {
                code: true,
                permissions: {
                  select: { permission: { select: { code: true } } },
                },
              },
            },
          },
        },
        assets: { select: { kind: true, updatedAt: true } },
      },
    });
    if (!row) return null;

    const roleCodes = row.roles.map((item) => item.role.code);
    const granted = new Set<string>();
    for (const item of row.roles) {
      for (const permission of item.role.permissions) {
        granted.add(permission.permission.code);
      }
    }
    const isAdmin = roleCodes.includes("admin");
    const permissions = isAdmin ? ["*"] : [...granted].sort();

    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName,
      roles: roleCodes,
      permissions,
      assets: row.assets,
    };
  }

  create(data: {
    authSubject: string;
    email: string;
    displayName: string | null;
    passwordHash: string;
    status: "active" | "disabled";
    roleIds: string[];
  }): Promise<UserRow> {
    return this.prisma.user.create({
      data: {
        authSubject: data.authSubject,
        email: data.email,
        displayName: data.displayName,
        passwordHash: data.passwordHash,
        status: data.status,
        roles: {
          create: data.roleIds.map((roleId) => ({ roleId })),
        },
      },
      select: USER_SELECT,
    });
  }

  update(id: string, data: Prisma.UserUpdateInput): Promise<UserRow> {
    return this.prisma.user.update({
      where: { id },
      data,
      select: USER_SELECT,
    });
  }

  /** 整组替换角色（先删后建，一次事务） */
  replaceRoles(userId: string, roleIds: string[]): Promise<UserRow> {
    return this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId } });
      if (roleIds.length > 0) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId, roleId })),
        });
      }
      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: USER_SELECT,
      });
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }

  findRoleIds(codes: string[]) {
    return this.prisma.role.findMany({
      where: { code: { in: codes } },
      select: { id: true, code: true },
    });
  }
}
