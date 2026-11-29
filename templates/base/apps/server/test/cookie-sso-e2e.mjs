/**
 * 浏览器 Cookie SSO 验收：Eta 登录页、会话 Cookie、退出、防开放重定向、跨站登录拒绝。
 * 前置：server 启动、数据库已 seed。
 * 运行：`pnpm --filter @starter/server test:cookie`
 */
import { config } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

let dir = dirname(fileURLToPath(import.meta.url));
for (let i = 0; i < 5; i++) {
  const candidate = resolve(dir, ".env");
  if (existsSync(candidate)) {
    config({ path: candidate });
    break;
  }
  dir = resolve(dir, "..");
}

const BASE = process.env.API_BASE ?? "http://localhost:47100/starter/api";
const ORIGIN = new URL(BASE).origin;
const EMAIL = process.env.SEED_TENANT_ADMIN_EMAIL ?? "tenantadmin@example.com";
const PASSWORD =
  process.env.SEED_TENANT_ADMIN_PASSWORD ??
  process.env.SEED_USER_PASSWORD ??
  "seed_pwd_2026";
const RETURN_TO = "http://localhost:47174/";

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed++;
};

const form = (fields) =>
  new URLSearchParams({
    email: EMAIL,
    password: PASSWORD,
    returnTo: RETURN_TO,
    ...fields,
  });

const login = (fields, origin = ORIGIN) =>
  fetch(`${BASE}/auth/login`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      ...(origin ? { origin } : {}),
    },
    body: form(fields),
  });

const page = await fetch(`${BASE}/auth/login?returnTo=${encodeURIComponent(RETURN_TO)}`);
const html = await page.text();
check("登录页 200", page.status === 200, `HTTP ${page.status}`);
check("渲染邮箱输入", html.includes('name="email"'), "");
check("渲染密码输入", html.includes('name="password"'), "");
check("渲染登录表单", html.includes('method="post"'), "");

const wrong = await login({ password: "definitely-wrong" });
const wrongHtml = await wrong.text();
check("错误密码返回页面 200", wrong.status === 200, `HTTP ${wrong.status}`);
check("显示错误提示", wrongHtml.includes("邮箱或密码不正确"), "");

const crossOrigin = await login({}, "https://evil.example");
check("跨站登录 403", crossOrigin.status === 403, `HTTP ${crossOrigin.status}`);

const success = await login({});
check("登录成功 303", success.status === 303, `HTTP ${success.status}`);
check(
  "跳回白名单来源",
  success.headers.get("location") === RETURN_TO,
  success.headers.get("location") ?? "",
);
const setCookie = success.headers.getSetCookie?.()[0] ?? "";
const cookie = setCookie.split(";")[0] ?? "";
check("下发 httpOnly 会话 Cookie", cookie.includes("__Host-sid="), setCookie);
check("Cookie HttpOnly", setCookie.includes("HttpOnly"), "");
check("Cookie SameSite", /SameSite=Lax/i.test(setCookie), "");

const me = await fetch(`${BASE}/me`, { headers: { cookie } });
check("Cookie 可访问 /me", me.status === 200, `HTTP ${me.status}`);

const evil = await login({ returnTo: "https://evil.example/" });
check(
  "拒绝开放重定向",
  evil.headers.get("location") === RETURN_TO,
  evil.headers.get("location") ?? "",
);
const secondCookie = (evil.headers.getSetCookie?.()[0] ?? "").split(";")[0] ?? "";

const logout = await fetch(`${BASE}/auth/logout`, {
  redirect: "manual",
  headers: { cookie: secondCookie },
});
check("退出登录 303", logout.status === 303, `HTTP ${logout.status}`);
check(
  "退出后清 Cookie",
  (logout.headers.getSetCookie?.()[0] ?? "").includes("Max-Age=0"),
  logout.headers.getSetCookie?.()[0] ?? "",
);
const after = await fetch(`${BASE}/me`, { headers: { cookie: secondCookie } });
check("退出后 /me 401", after.status === 401, `HTTP ${after.status}`);

if (failed > 0) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\nCookie SSO 验收通过");
