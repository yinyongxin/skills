import { createRootRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/AdminLayout";

/**
 * 鉴权由 httpOnly Cookie + 接口 401 统一处理（见 lib/api-client.ts）。
 * 前端无法读取 Cookie，因此不再在路由层做同步登录判断。
 */
export const Route = createRootRoute({
  component: AdminLayout,
});
