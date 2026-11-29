import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Can } from "@nestjs/authorization";
import { API_ROUTES, asRoute, PERMISSIONS } from "../shared";
import { RequirePermission } from "../auth/decorators/permission.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { ErrorResponseDto } from "../dto/error-response.dto";
import {
  PermissionListResponseDto,
  PermissionResponseDto,
} from "./dto/permission-response.dto";
import { QueryPermissionsDto } from "./dto/query-permissions.dto";
import { PermissionsService } from "./permissions.service";

/**
 * 权限点目录（/permissions），只读。
 *
 * 权限点是后端契约：由 seed / 迁移维护，前端和租户角色只能引用，不能增删改。
 */
@ApiTags("permissions")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({ type: ErrorResponseDto })
@UseGuards(PermissionsGuard)
@Controller(asRoute(API_ROUTES.permissions))
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @ApiOperation({ summary: "权限点列表（分页 / name、code 搜索）" })
  @ApiOkResponse({ type: PermissionListResponseDto })
  @Get()
  @RequirePermission(PERMISSIONS.roleRead)
  @Can.Anyone()
  list(@Query() query: QueryPermissionsDto): Promise<PermissionListResponseDto> {
    return this.permissions.list(query);
  }

  @ApiOperation({ summary: "权限点详情" })
  @ApiOkResponse({ type: PermissionResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @Get(":id")
  @RequirePermission(PERMISSIONS.roleRead)
  @Can.Anyone()
  get(@Param("id", ParseUUIDPipe) id: string): Promise<PermissionResponseDto> {
    return this.permissions.get(id);
  }
}
