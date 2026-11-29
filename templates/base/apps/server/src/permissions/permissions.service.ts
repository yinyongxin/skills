import { Injectable, NotFoundException } from "@nestjs/common";
import type {
  PermissionListResponseDto,
  PermissionResponseDto,
} from "./dto/permission-response.dto";
import type { QueryPermissionsDto } from "./dto/query-permissions.dto";
import {
  PermissionsRepository,
  type PermissionRow,
} from "./repositories/permissions.repository";

const toDto = (row: PermissionRow): PermissionResponseDto => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description,
  roleCount: row._count.roles,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/** 全局权限点目录（只读；由 seed / 迁移维护） */
@Injectable()
export class PermissionsService {
  constructor(private readonly permissions: PermissionsRepository) {}

  async list(query: QueryPermissionsDto): Promise<PermissionListResponseDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const { rows, total } = await this.permissions.list({
      skip: (page - 1) * pageSize,
      take: pageSize,
      keyword: query.keyword,
    });

    return { items: rows.map(toDto), total, page, pageSize };
  }

  async get(id: string): Promise<PermissionResponseDto> {
    const row = await this.permissions.findById(id);
    if (!row) throw new NotFoundException("权限点不存在");
    return toDto(row);
  }
}
