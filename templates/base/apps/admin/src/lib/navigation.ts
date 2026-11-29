import {
  IconBook,
  IconChartPie3,
  IconFileText,
  IconFiles,
  IconGauge,
  IconHistory,
  IconLock,
  IconSettings,
  IconUsers,
  type TablerIcon,
} from "@tabler/icons-react";
import { PERMISSIONS, type PermissionCode } from "@starter/shared";
import { usePermissions } from "./permissions";

/**
 * 管理端导航唯一数据源：单租户部署，菜单只按权限点过滤。
 * 三种布局只负责渲染，不再各自维护菜单数组。
 */
export type NavNode = {
  key: string;
  label: string;
  icon?: TablerIcon;
  /** 叶子节点路由；分组节点不填 */
  to?: string;
  /** 顶部大菜单的说明文案，侧栏会忽略 */
  description?: string;
  /** 单个权限点；大多数菜单只需要一个读权限 */
  permission?: PermissionCode;
  /** 多权限规则；与 permission 可同时存在，两者都满足才显示 */
  permissions?: {
    /** 全部满足 */
    all?: PermissionCode[];
    /** 任意一个满足 */
    any?: PermissionCode[];
  };
  /** 侧栏默认展开 */
  initiallyOpened?: boolean;
  children?: NavNode[];
};

export const NAV_TREE: NavNode[] = [
  {
    key: "dashboard",
    label: "工作台",
    icon: IconGauge,
    to: "/",
    description: "待办列表与常用入口",
  },
  {
    key: "access",
    label: "权限管理",
    icon: IconLock,
    initiallyOpened: true,
    children: [
      {
        key: "members",
        label: "成员",
        icon: IconUsers,
        to: "/access/users",
        description: "部署成员与角色分配",
        permission: PERMISSIONS.userRead,
      },
      {
        key: "roles",
        label: "角色",
        icon: IconBook,
        to: "/access/roles",
        description: "角色与权限分配",
        permission: PERMISSIONS.roleRead,
      },
      {
        key: "permissions",
        label: "权限点",
        icon: IconChartPie3,
        to: "/access/permissions",
        description: "后端定义的权限点目录",
        permission: PERMISSIONS.roleRead,
      },
    ],
  },
  {
    key: "system",
    label: "系统",
    icon: IconSettings,
    initiallyOpened: true,
    children: [
      {
        key: "files",
        label: "文件",
        icon: IconFiles,
        to: "/files",
        description: "部署文件库",
        permission: PERMISSIONS.fileRead,
      },
      {
        key: "logs",
        label: "日志",
        icon: IconFileText,
        to: "/observability/logs",
        description: "Loki 日志检索",
        permission: PERMISSIONS.logRead,
      },
      {
        key: "audit-logs",
        label: "审计日志",
        icon: IconHistory,
        to: "/observability/audit-logs",
        description: "关键操作审计",
        permission: PERMISSIONS.auditRead,
      },
    ],
  },
];

const canSeeNode = (
  node: NavNode,
  can: (permission: string) => boolean,
): boolean => {
  if (node.permission && !can(node.permission)) return false;

  if (
    node.permissions?.all?.length &&
    node.permissions.all.some((permission) => !can(permission))
  ) {
    return false;
  }

  if (
    node.permissions?.any?.length &&
    !node.permissions.any.some((permission) => can(permission))
  ) {
    return false;
  }

  return true;
};

const filterNode = (
  node: NavNode,
  can: (permission: string) => boolean,
): NavNode | null => {
  if (!canSeeNode(node, can)) return null;

  if (!node.children?.length) {
    return node.to ? node : null;
  }

  const children = node.children
    .map((child) => filterNode(child, can))
    .filter((child): child is NavNode => Boolean(child));

  return children.length > 0 ? { ...node, children } : null;
};

/** 当前用户可见的导航树 */
export const useNavigation = () => {
  const { can } = usePermissions();
  const tree = NAV_TREE.map((node) => filterNode(node, can)).filter(
    (node): node is NavNode => Boolean(node),
  );

  return { tree };
};
