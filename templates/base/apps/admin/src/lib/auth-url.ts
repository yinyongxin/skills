/**
 * 统一认证入口地址。
 *
 * 开发环境默认指向 server（47100）；生产用 VITE_AUTH_URL 指向 auth 域，
 * 例如 https://auth.example.com/starter/api/auth。
 */
const AUTH_BASE = (
  import.meta.env.VITE_AUTH_URL ??
  "http://localhost:47100/starter/api/auth"
).replace(/\/$/, "");

const currentReturnTo = (): string =>
  window.location.pathname === "/login"
    ? `${window.location.origin}/`
    : window.location.href;

export const authLoginUrl = (returnTo = currentReturnTo()): string =>
  `${AUTH_BASE}/login?returnTo=${encodeURIComponent(returnTo)}`;

export const authLogoutUrl = (): string =>
  `${AUTH_BASE}/logout?returnTo=${encodeURIComponent(`${window.location.origin}/`)}`;

let redirecting = false;

/** 401 时整页跳到认证服务；并发失败只跳一次 */
export const redirectToLogin = (): void => {
  if (redirecting || window.location.pathname === "/login") return;
  redirecting = true;
  window.location.assign(authLoginUrl());
};
