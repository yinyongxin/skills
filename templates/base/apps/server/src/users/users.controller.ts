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
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { CurrentUser } from "@nestjs/authentication";
import { Can } from "@nestjs/authorization";
import { API_ROUTES, asRoute, PERMISSIONS } from "../shared";
import { Audit } from "../audit/audit.decorator";
import { RequirePermission } from "../auth/decorators/permission.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { ErrorResponseDto } from "../dto/error-response.dto";
import { CreateUserDto } from "./dto/create-user.dto";
import { QueryUsersDto } from "./dto/query-users.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserListResponseDto, UserResponseDto } from "./dto/user-response.dto";
import { UsersService } from "./users.service";

/**
 * 部署成员管理（/users）。
 * 单租户部署：用户就是当前部署的成员，角色是部署级角色。
 * 删除用户会级联移除角色，因此禁止删除当前登录用户。
 */
@ApiTags("users")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({ type: ErrorResponseDto })
@UseGuards(PermissionsGuard)
@Controller(asRoute(API_ROUTES.users))
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @ApiOperation({ summary: "成员列表（分页 / 状态 / email、displayName 搜索）" })
  @ApiOkResponse({ type: UserListResponseDto })
  @Get()
  @RequirePermission(PERMISSIONS.userRead)
  @Can.Anyone()
  list(@Query() query: QueryUsersDto): Promise<UserListResponseDto> {
    return this.users.list(query);
  }

  @ApiOperation({ summary: "成员详情" })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @Get(":id")
  @RequirePermission(PERMISSIONS.userRead)
  @Can.Anyone()
  get(@Param("id", ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.users.get(id);
  }

  @ApiOperation({ summary: "添加成员（邮箱 + 初始密码 + 角色）" })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  @Post()
  @RequirePermission(PERMISSIONS.userWrite)
  @Can.Anyone()
  @Audit({ action: "user.create", resource: "user" })
  create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
    return this.users.create(dto);
  }

  @ApiOperation({ summary: "更新成员（资料 / 状态 / 密码 / 角色）" })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @ApiConflictResponse({ type: ErrorResponseDto })
  @Patch(":id")
  @RequirePermission(PERMISSIONS.userWrite)
  @Can.Anyone()
  @Audit({ action: "user.update", resource: "user" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser("id") currentUserId: string,
  ): Promise<UserResponseDto> {
    return this.users.update(id, dto, currentUserId);
  }

  @ApiOperation({ summary: "删除成员（不能删除自己）" })
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @HttpCode(204)
  @Delete(":id")
  @RequirePermission(PERMISSIONS.userWrite)
  @Can.Anyone()
  @Audit({ action: "user.delete", resource: "user" })
  remove(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentUser("id") currentUserId: string,
  ): Promise<void> {
    return this.users.remove(id, currentUserId);
  }
}
