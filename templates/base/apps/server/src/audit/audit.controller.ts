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
import { AuditQueryService } from "./audit-query.service";
import { AuditLogDto, AuditLogListResponseDto } from "./dto/audit-log.dto";
import { QueryAuditLogsDto } from "./dto/query-audit-logs.dto";

/**
 * 审计日志查询（需要 audit:read）。
 *
 * 审计表是 append-only 的：这里只暴露读接口，不提供修改 / 删除。
 */
@ApiTags("audit-logs")
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@ApiForbiddenResponse({ type: ErrorResponseDto })
@UseGuards(PermissionsGuard)
@Controller(asRoute(API_ROUTES.auditLogs))
export class AuditController {
  constructor(private readonly audit: AuditQueryService) {}

  @ApiOperation({ summary: "审计日志列表（动作 / 资源 / 结果 / 操作者 / traceId）" })
  @ApiOkResponse({ type: AuditLogListResponseDto })
  @Get()
  @RequirePermission(PERMISSIONS.auditRead)
  @Can.Anyone()
  list(@Query() query: QueryAuditLogsDto): Promise<AuditLogListResponseDto> {
    return this.audit.list(query);
  }

  @ApiOperation({ summary: "审计日志详情（含 before / after）" })
  @ApiOkResponse({ type: AuditLogDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  @Get(":id")
  @RequirePermission(PERMISSIONS.auditRead)
  @Can.Anyone()
  get(@Param("id", ParseUUIDPipe) id: string): Promise<AuditLogDto> {
    return this.audit.get(id);
  }
}
