import { Injectable } from "@nestjs/common";
import type { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { QueryRolesDto } from "./dto/role.dto";

const roleInclude = {
  permissions: { select: { permission: { select: { code: true } } } },
  _count: { select: { users: true, permissions: true } },
} as const;

export type RoleRow = Prisma.RoleGetPayload<{ include: typeof roleInclude }>;

@Injectable()
export class RolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: QueryRolesDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.RoleWhereInput = {
      ...(query.kind ? { isSystem: query.kind === "system" } : {}),
      ...(query.keyword
        ? {
            OR: [
              { code: { contains: query.keyword, mode: "insensitive" } },
              { name: { contains: query.keyword, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.role.count({ where }),
      this.prisma.role.findMany({
        where,
        include: roleInclude,
        orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { total, rows, page, pageSize };
  }

  findById(id: string): Promise<RoleRow | null> {
    return this.prisma.role.findUnique({ where: { id }, include: roleInclude });
  }

  findByCode(code: string): Promise<RoleRow | null> {
    return this.prisma.role.findUnique({ where: { code }, include: roleInclude });
  }

  options() {
    return this.prisma.role.findMany({
      select: { id: true, code: true, name: true },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    });
  }

  findPermissionIds(codes: string[]) {
    return this.prisma.permission.findMany({
      where: { code: { in: codes } },
      select: { id: true, code: true },
    });
  }

  create(data: {
    code: string;
    name: string;
    description?: string | null;
    permissionIds: string[];
  }): Promise<RoleRow> {
    return this.prisma.role.create({
      data: {
        code: data.code,
        name: data.name,
        description: data.description ?? null,
        permissions: {
          create: data.permissionIds.map((permissionId) => ({ permissionId })),
        },
      },
      include: roleInclude,
    });
  }

  update(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      permissionIds?: string[];
    },
  ): Promise<RoleRow> {
    return this.prisma.$transaction(async (tx) => {
      if (data.permissionIds) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (data.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: data.permissionIds.map((permissionId) => ({
              roleId: id,
              permissionId,
            })),
          });
        }
      }
      return tx.role.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
        },
        include: roleInclude,
      });
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.role.delete({ where: { id } });
  }

  countUsers(roleId: string): Promise<number> {
    return this.prisma.userRole.count({ where: { roleId } });
  }
}
