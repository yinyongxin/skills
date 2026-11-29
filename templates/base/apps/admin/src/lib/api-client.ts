import { client } from "@starter/api/generated";
import { redirectToLogin } from "./auth-url";

// 生成路径已含 API_PREFIX，baseUrl 留空走 Vite 代理
client.setConfig({ baseUrl: "", credentials: "include" });

// 会话由 httpOnly Cookie 承载：前端不注入 Authorization，也不接触 token
client.interceptors.response.use((response) => {
  if (response.status === 401) redirectToLogin();
  return response;
});
