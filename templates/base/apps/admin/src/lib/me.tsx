import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { meControllerGet, type MeResponseDto } from "@starter/api/generated";
import { authStore } from "./auth";
import { getApiErrorMessage } from "./api-error";
import { queryKeys } from "../query/keys";

type MeState = {
  me: MeResponseDto | null;
  loading: boolean;
  error: string | null;
};

type MeContextValue = MeState & {
  /** 资料修改后重新拉取 /me */
  refresh: () => void;
};

const MeContext = createContext<MeContextValue>({
  me: null,
  loading: true,
  error: null,
  refresh: () => undefined,
});

/** 当前登录用户资料（/me），服务端状态由 TanStack Query 缓存。 */
export const MeProvider = ({ children }: { children: ReactNode }) => {
  const enabled = authStore.isAuthenticated();
  const query = useQuery({
    queryKey: queryKeys.me,
    enabled,
    queryFn: async () => {
      const res = await meControllerGet();
      if (res.error || !res.data) {
        throw new Error(getApiErrorMessage(res.error, "加载用户信息失败"));
      }
      return res.data;
    },
  });

  const refresh = useCallback(() => {
    void query.refetch();
  }, [query.refetch]);

  const value = useMemo<MeContextValue>(
    () => ({
      me: query.data ?? null,
      loading: enabled && query.isPending,
      error: query.error instanceof Error ? query.error.message : null,
      refresh,
    }),
    [enabled, query.data, query.isPending, query.error, refresh],
  );

  return <MeContext.Provider value={value}>{children}</MeContext.Provider>;
};

export const useMe = () => useContext(MeContext);
