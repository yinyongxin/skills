import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../../prisma/prisma.service";
import type { Authorization } from "../authz.types";
import { PERMISSION_METADATA } from "../decorators/permission.decorator";

/**
 * 全局权限守卫（单租户）：
 * - 角色和权限点都是部署级的，不再按 tenantId 过滤；
 * - `@RequirePermission()` 声明的权限点全部满足才放行；
 * - admin 角色视为拥有全部权限（`["*"]`），避免新增权限点后把自己锁死。
 *
 * 认证由全局 AuthenticationGuard 先行完成；这里只做授权。
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      user?: { id?: string };
      authz?: Authorization;
    }>();

    const userId = req.user?.id;
    if (!userId) throw new ForbiddenException("需要先登录");

    const roles = await this.prisma.userRole.findMany({
      where: { userId },
      select: {
        role: {
          select: {
            code: true,
            permissions: { select: { permission: { select: { code: true } } } },
          },
        },
      },
    });

    const roleCodes = roles.map((row) => row.role.code);
    const role = roleCodes.includes("admin") ? "admin" : "member";

    const granted = new Set<string>();
    for (const row of roles) {
      for (const item of row.role.permissions) granted.add(item.permission.code);
    }
    const permissions = role === "admin" ? ["*"] : [...granted].sort();

    const required =
      this.reflector.getAllAndOverride<string[]>(PERMISSION_METADATA, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (required.length > 0 && !permissions.includes("*")) {
      const missing = required.filter((code) => !granted.has(code));
      if (missing.length > 0) {
        throw new ForbiddenException(`缺少权限: ${missing.join(", ")}`);
      }
    }

    req.authz = { userId, role, permissions };
    return true;
  }
}
