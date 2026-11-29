import { useEffect } from "react";
import { Text } from "@mantine/core";
import { redirectToLogin } from "@/lib/auth-url";

/** 旧登录路由：统一跳转到认证服务的服务端登录页 */
export const LoginContent = () => {
  useEffect(() => {
    redirectToLogin();
  }, []);

  return (
    <Text c="dimmed" size="sm">
      正在跳转到统一登录…
    </Text>
  );
};
