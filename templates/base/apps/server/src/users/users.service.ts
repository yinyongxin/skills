import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PasswordHasher } from "@nestjs/authentication";
import { randomUUID } from "node:crypto";
import type { Prisma } from "../generated/prisma/client";
import { AuditContext } from "../audit/audit-context";
import { UserAssetsService } from "./assets/user-assets.service";
import type { CreateUserDto } from "./dto/create-user.dto";
import type { QueryUsersDto } from "./dto/query-users.dto";
import type { UpdateUserDto } from "./dto/update-user.dto";
import type {
  UserListResponseDto,
  UserResponseDto,
} from "./dto/user-response.dto";
import { UsersRepository, type UserRow } from "./repositories/users.repository";

const toDto = (row: UserRow): UserResponseDto => ({
  id: row.id,
  email: row.email,
  displayName: row.displayName,
  status: row.status,
  roles: row.roles.map((item) => item.role),
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly userAssets: UserAssetsService,
  ) {}

  async list(query: QueryUsersDto): Promise<UserListResponseDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const [rows, total] = await this.users.list({
      skip: (page - 1) * pageSize,
      take: pageSize,
      status: query.status,
      keyword: query.keyword,
    });

    return { items: rows.map(toDto), total, page, pageSize };
  }

  async get(id: string): Promise<UserResponseDto> {
    const row = await this.users.findById(id);
    if (!row) throw new NotFoundException("用户不存在");
    return toDto(row);
  }

  private async resolveRoleIds(codes: string[]): Promise<string[]> {
    const rows = await this.users.findRoleIds(codes);
    if (rows.length !== new Set(codes).size) {
      const found = new Set(rows.map((row) => row.code));
      const missing = codes.filter((code) => !found.has(code));
      throw new BadRequestException(`未知角色：${missing.join(", ")}`);
    }
    return rows.map((row) => row.id);
  }

  async create(input: CreateUserDto): Promise<UserResponseDto> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictException("邮箱已存在");
    }

    const roleCodes = input.roleCodes?.length ? input.roleCodes : ["member"];
    const roleIds = await this.resolveRoleIds(roleCodes);

    const row = await this.users.create({
      authSubject: `local:${randomUUID()}`,
      email: input.email,
      displayName: input.displayName ?? null,
      passwordHash: await new PasswordHasher().hash(input.password),
      status: input.status ?? "active",
      roleIds,
    });
    return toDto(row);
  }

  async update(
    id: string,
    input: UpdateUserDto,
    currentUserId: string,
  ): Promise<UserResponseDto> {
    const before = await this.get(id);
    AuditContext.setBefore(before);

    if (input.email && input.email !== before.email) {
      const existing = await this.users.findByEmail(input.email);
      if (existing && existing.id !== id) throw new ConflictException("邮箱已存在");
    }

    const roleIds =
      input.roleCodes !== undefined
        ? await this.resolveRoleIds(input.roleCodes)
        : undefined;

    if (
      roleIds !== undefined &&
      id === currentUserId &&
      !input.roleCodes?.includes("admin")
    ) {
      throw new BadRequestException("不能移除自己的 admin 角色");
    }

    const data: Prisma.UserUpdateInput = {};
    if (input.email !== undefined) data.email = input.email;
    if (input.displayName !== undefined) data.displayName = input.displayName;
    if (input.status !== undefined) data.status = input.status;
    if (input.password) {
      data.passwordHash = await new PasswordHasher().hash(input.password);
    }

    const updated = await this.users.update(id, data);
    const row = roleIds !== undefined
      ? await this.users.replaceRoles(id, roleIds)
      : updated;
    return toDto(row);
  }

  /** 删除用户会级联移除其角色；不允许删除当前登录用户 */
  async remove(id: string, currentUserId: string): Promise<void> {
    if (id === currentUserId) {
      throw new ForbiddenException("不能删除当前登录用户");
    }

    const before = await this.get(id);
    AuditContext.setBefore(before);
    await this.userAssets.removeAll(id);
    await this.users.remove(id);
  }
}
