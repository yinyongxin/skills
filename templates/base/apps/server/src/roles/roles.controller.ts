import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Can } from "@nestjs/authorization";
import { API_ROUTES, asRoute, PERMISSIONS } from "../shared";
import { Audit } from "../audit/audit.decorator";
import { RequirePermission } from "../auth/decorators/permission.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { ErrorResponseDto } from "../dto/error-response.dto";
import { CreateRoleDto, UpdateRoleDto } from "./dto/create-role.dto";
import {
  QueryRolesDto,
  RoleDto,
  RoleListResponseDto,
  RoleOptionDto,
} from "./dto/role.dto";
import { RolesService } from "./roles.service";

@ApiTags("roles")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@UseGuards(PermissionsGuard)
@Controller(asRoute(API_ROUTES.roles))
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @ApiOperation({ summary: "角色列表" })
  @ApiOkResponse({ type: RoleListResponseDto })
  @Get()
  @RequirePermission(PERMISSIONS.roleRead)
  @Can.Anyone()
  list(@Query() query: QueryRolesDto): Promise<RoleListResponseDto> {
    return this.roles.list(query);
  }

  @ApiOperation({ summary: "角色选项（下拉框）" })
  @ApiOkResponse({ type: [RoleOptionDto] })
  @Get(asRoute(API_ROUTES.roleOptions))
  @RequirePermission(PERMISSIONS.roleRead)
  @Can.Anyone()
  options(): Promise<RoleOptionDto[]> {
    return this.roles.options();
  }

  @ApiOperation({ summary: "角色详情" })
  @ApiOkResponse({ type: RoleDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @Get(":id")
  @RequirePermission(PERMISSIONS.roleRead)
  @Can.Anyone()
  get(@Param("id", ParseUUIDPipe) id: string): Promise<RoleDto> {
    return this.roles.get(id);
  }

  @ApiOperation({ summary: "创建角色" })
  @ApiCreatedResponse({ type: RoleDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  @Post()
  @RequirePermission(PERMISSIONS.roleWrite)
  @Can.Anyone()
  @Audit({ action: "role.create", resource: "role" })
  create(@Body() dto: CreateRoleDto): Promise<RoleDto> {
    return this.roles.create(dto);
  }

  @ApiOperation({ summary: "更新角色（名称 / 描述 / 权限点）" })
  @ApiOkResponse({ type: RoleDto })
  @Patch(":id")
  @RequirePermission(PERMISSIONS.roleWrite)
  @Can.Anyone()
  @Audit({ action: "role.update", resource: "role" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
  ): Promise<RoleDto> {
    return this.roles.update(id, dto);
  }

  @ApiOperation({ summary: "删除角色（内置角色 / 有用户时拒绝）" })
  @ApiNoContentResponse()
  @HttpCode(204)
  @Delete(":id")
  @RequirePermission(PERMISSIONS.roleWrite)
  @Can.Anyone()
  @Audit({
    action: "role.delete",
    resource: "role",
    recordResult: false,
    resourceId: (_data, req) => req.params.id ?? null,
  })
  async remove(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    await this.roles.remove(id);
  }
}
