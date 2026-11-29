import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AuditContext } from "../audit/audit-context";
import type { CreateRoleDto, UpdateRoleDto } from "./dto/create-role.dto";
import type {
  QueryRolesDto,
  RoleDto,
  RoleListResponseDto,
  RoleOptionDto,
} from "./dto/role.dto";
import { RolesRepository, type RoleRow } from "./roles.repository";

const toDto = (row: RoleRow): RoleDto => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description,
  isSystem: row.isSystem,
  permissionCodes: row.permissions
    .map((item) => item.permission.code)
    .sort(),
  permissionCount: row._count.permissions,
  userCount: row._count.users,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class RolesService {
  constructor(private readonly roles: RolesRepository) {}

  async list(query: QueryRolesDto): Promise<RoleListResponseDto> {
    const { rows, total, page, pageSize } = await this.roles.list(query);
    return { items: rows.map(toDto), total, page, pageSize };
  }

  async options(): Promise<RoleOptionDto[]> {
    return this.roles.options();
  }

  async get(id: string): Promise<RoleDto> {
    const row = await this.roles.findById(id);
    if (!row) throw new NotFoundException("角色不存在");
    return toDto(row);
  }

  private async resolvePermissionIds(codes: string[]): Promise<string[]> {
    const rows = await this.roles.findPermissionIds(codes);
    if (rows.length !== new Set(codes).size) {
      const found = new Set(rows.map((row) => row.code));
      const missing = codes.filter((code) => !found.has(code));
      throw new BadRequestException(`未知权限点：${missing.join(", ")}`);
    }
    return rows.map((row) => row.id);
  }

  async create(input: CreateRoleDto): Promise<RoleDto> {
    if (await this.roles.findByCode(input.code)) {
      throw new ConflictException("角色 code 已存在");
    }
    const permissionIds = await this.resolvePermissionIds(input.permissionCodes);
    const row = await this.roles.create({
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      permissionIds,
    });
    return toDto(row);
  }

  async update(id: string, input: UpdateRoleDto): Promise<RoleDto> {
    const before = await this.get(id);
    AuditContext.setBefore(before);

    const permissionIds =
      input.permissionCodes !== undefined
        ? await this.resolvePermissionIds(input.permissionCodes)
        : undefined;

    const row = await this.roles.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(permissionIds !== undefined ? { permissionIds } : {}),
    });
    return toDto(row);
  }

  async remove(id: string): Promise<void> {
    const role = await this.roles.findById(id);
    if (!role) throw new NotFoundException("角色不存在");
    if (role.isSystem) throw new BadRequestException("内置角色不能删除");

    const users = await this.roles.countUsers(id);
    if (users > 0) {
      throw new ConflictException("该角色还有用户，请先调整用户角色");
    }

    AuditContext.setBefore(toDto(role));
    await this.roles.remove(id);
  }
}
