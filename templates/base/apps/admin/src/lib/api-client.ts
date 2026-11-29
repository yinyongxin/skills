import { authControllerRefresh, client } from "@starter/api/generated";
import { authStore } from "./auth";

client.setConfig({ baseUrl: "" });

// 请求拦截：统一注入 Bearer token
client.interceptors.request.use((request) => {
  const token = authStore.getToken();
  if (token) request.headers.set("Authorization", `Bearer ${token}`);
  return request;
});

// 响应拦截：refresh 也失败时（仍是 401）清理登录态并跳登录页
client.interceptors.response.use((response) => {
  if (response.status === 401) {
    authStore.clear();
    if (window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }
  return response;
});

let refreshing: Promise<boolean> | null = null;

/** 单飞刷新：并发 401 只换一次 token，避免触发服务端的重放保护 */
const refreshSession = (): Promise<boolean> => {
  if (refreshing) return refreshing;

  refreshing = (async () => {
    const refreshToken = authStore.getRefreshToken();
    if (!refreshToken) return false;
    try {
      // 这个请求本身也走 authFetch：URL 命中 /auth/refresh，不会再递归刷新
      const res = await authControllerRefresh({ body: { refreshToken } });
      if (res.error || !res.data) return false;
      authStore.setToken(res.data.accessToken);
      authStore.setRefreshToken(res.data.refreshToken);
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });

  return refreshing;
};

const isAuthEndpoint = (url: string): boolean =>
  url.includes("/auth/refresh") ||
  url.includes("/auth/sign-in") ||
  url.includes("/auth/sign-out");

/**
 * 401 时静默刷新并重试一次。
 *
 * 重试前先 clone 原请求：Request body 是一次性流，第一次 `fetch` 后不能再读。
 * 兼容全局 fetch 的两种调用签名（字符串 / Request）。
 */
const authFetch = async (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> => {
  const request = input instanceof Request && !init ? input : new Request(input, init);
  const retry = request.clone();
  const response = await fetch(request);

  if (response.status !== 401 || isAuthEndpoint(request.url)) return response;
  if (!(await refreshSession())) return response;

  retry.headers.set("Authorization", `Bearer ${authStore.getToken() ?? ""}`);
  return fetch(retry);
};

client.setConfig({ baseUrl: "", fetch: authFetch });
