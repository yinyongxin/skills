import { QueryClient } from "@tanstack/react-query";

/**
 * 管理端服务端状态缓存。
 *
 * - `staleTime` 30s：管理后台数据变化不频繁，避免每次挂载都重新拉
 * - `retry: 1`：管理端请求失败重试一次，避免网络抖动直接报错
 * - `refetchOnWindowFocus: false`：切回窗口不自动刷新，避免表格/筛选状态被重置
 * - `gcTime` 5min：离开页面后短期保留，切回来可秒开
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
