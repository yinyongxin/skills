import { useNavigate } from "@tanstack/react-router";
import { authControllerSignOut } from "@starter/api/generated";
import { authStore } from "./auth";
import { useMe } from "./me";
import { queryClient } from "../query/client";

/** 从登录态与 /me 派生 UserMenu 需要的用户信息与退出回调 */
export const useAuthUser = () => {
  const navigate = useNavigate();
  const { me } = useMe();
  const email = authStore.getEmail() ?? "";
  const localPart = email.split("@")[0] ?? "";
  const name = me?.displayName || localPart || "管理员";
  const roleLabel = me?.isPlatformAdmin ? "平台管理员" : "租户成员";

  return {
    user: { name, email, roleLabel, avatarUrl: me?.avatarUrl ?? null },
    onLogout: async () => {
      const refreshToken = authStore.getRefreshToken();
      if (refreshToken) {
        // 先撤销服务端 refresh token；失败也继续本地退出，避免卡住
        await authControllerSignOut({ body: { refreshToken } }).catch(
          () => undefined,
        );
      }
      authStore.clear();
      queryClient.clear();
      navigate({ to: "/login" });
    },
  };
};
