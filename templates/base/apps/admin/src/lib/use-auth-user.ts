import { useMe } from "./me";
import { authLogoutUrl } from "./auth-url";

/** 从 /me 派生 UserMenu 需要的用户信息与退出回调 */
export const useAuthUser = () => {
  const { me } = useMe();
  const email = me?.email ?? "";
  const localPart = email.split("@")[0] ?? "";
  const name = me?.displayName || localPart || "管理员";
  const roleLabel = me?.roles.includes("admin") ? "管理员" : "成员";

  return {
    user: { name, email, roleLabel, avatarUrl: me?.avatarUrl ?? null },
    onLogout: () => {
      // 会话是 httpOnly Cookie，只能由认证服务清除
      window.location.assign(authLogoutUrl());
    },
  };
};
