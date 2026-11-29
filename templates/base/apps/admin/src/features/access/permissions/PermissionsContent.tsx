import { useCallback, useRef } from "react";
import { Badge, Stack, Text } from "@mantine/core";
import {
  permissionsControllerList,
  type PermissionResponseDto,
} from "@starter/api/generated";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  DataTableCardList,
  DataTableContent,
  DataTableFilterBar,
  DataTablePagination,
  DataTableProvider,
  DataTableTable,
  DataTableToolbar,
  dataTableLabels,
  paginationLabels as pageLabels,
  useDataTable,
  type ColumnDef,
  type DataTableApi,
  type DataTableLabels,
  type QueryContext,
} from "@/components/DataTable";

type PermissionRow = {
  key: string;
  id: string;
  code: string;
  name: string;
  description: string;
  group: string;
  roleCount: number;
  updatedAt: string;
};

const toRow = (permission: PermissionResponseDto): PermissionRow => ({
  key: permission.id,
  id: permission.id,
  code: permission.code,
  name: permission.name,
  description: permission.description ?? "",
  group: permission.code.split(":")[0] ?? permission.code,
  roleCount: permission.roleCount,
  updatedAt: new Date(permission.updatedAt).toLocaleString(),
});

const labels: DataTableLabels = {
  ...dataTableLabels,
  searchPlaceholder: "搜索名称 / code",
  search: "搜索",
  moreFilters: "更多筛选",
  applyFilters: "应用筛选",
  cancelFilters: "取消",
  clearFilter: (label) => `清除${label}筛选`,
  emptyTitle: "暂无权限点",
  emptyDescription: "权限点由后端 seed / 迁移维护",
  create: "新建权限点",
  confirmDelete: (n) => `确定删除选中的 ${n} 个权限点？`,
};

const columns: ColumnDef<PermissionRow>[] = [
  {
    key: "code",
    title: "code",
    width: 220,
    render: (row) => (
      <Text size="sm" ff="monospace">
        {row.code}
      </Text>
    ),
  },
  { key: "name", title: "名称", width: 200 },
  {
    key: "group",
    title: "分组",
    width: 120,
    render: (row) => (
      <Badge variant="light" color="gray">
        {row.group}
      </Badge>
    ),
  },
  { key: "roleCount", title: "引用角色数", width: 110 },
  { key: "description", title: "说明", width: 260 },
];

/** 权限点目录：只读；增删改由后端 seed / 迁移负责 */
export const PermissionsContent = () => {
  const apiRef = useRef<DataTableApi<PermissionRow> | null>(null);

  const queryOptions = useCallback(async (ctx: QueryContext<PermissionRow>) => {
    const api = apiRef.current;
    api?.setLoading(true);
    try {
      const res = await permissionsControllerList({
        query: {
          page: ctx.page,
          pageSize: ctx.pageSize,
          ...(ctx.keyword ? { keyword: ctx.keyword } : {}),
        },
      });
      if (res.error) {
        api?.setError(getApiErrorMessage(res.error, "加载权限点失败"));
        return;
      }
      api?.setData((res.data?.items ?? []).map(toRow));
      api?.setTotal(res.data?.total ?? 0);
    } catch (err) {
      api?.setError(err instanceof Error ? err.message : "加载失败");
    } finally {
      api?.setLoading(false);
    }
  }, []);

  const table = useDataTable<PermissionRow>({
    getRowKey: (row) => row.key,
    keywordFields: ["name", "code"],
    columns,
    filterFields: [],
    labels,
    paginationLabels: pageLabels,
    queryOptions,
  });

  apiRef.current = table;

  return (
    <Stack gap="md">
      <DataTableProvider table={table}>
        <DataTableFilterBar />
        <DataTableToolbar />
        <DataTableContent>
          <DataTableTable />
          <DataTableCardList />
        </DataTableContent>
        <DataTablePagination />
      </DataTableProvider>
    </Stack>
  );
};
