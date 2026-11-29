/** 当前用户的全局授权信息，由 PermissionsGuard 写入 request */
export interface Authorization {
  userId: string;
  /** 主角色：admin / member；自定义角色暂按 member 处理 */
  role: string;
  /** 权限点并集；admin 视为 ["*"] */
  permissions: string[];
}
