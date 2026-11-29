/**
 * 刷新令牌验收：登录返回 token 对、刷新轮换、重放保护、退出撤销、改密失效。
 * 前置：server 启动、数据库已 seed。
 * 运行：`pnpm --filter @starter/server test:refresh`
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
const EMAIL = process.env.SEED_USER_EMAIL ?? "admin@example.com";
const PASSWORD = process.env.SEED_USER_PASSWORD ?? "seed_pwd_2026";

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed++;
};

async function request(method, path, body, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // 空响应
  }
  return { status: res.status, json, text };
}

const signIn = async (email, password) => {
  const res = await request("POST", "/auth/sign-in", { email, password });
  return { res, token: res.json?.accessToken, refresh: res.json?.refreshToken };
};

const admin = await signIn(EMAIL, PASSWORD);
check("登录返回 access + refresh", Boolean(admin.token && admin.refresh), `HTTP ${admin.res.status}`);
check("返回 expiresIn", admin.res.json?.expiresIn === 900, String(admin.res.json?.expiresIn));

const me = await request("GET", "/me", undefined, admin.token);
check("access token 可用", me.status === 200, `HTTP ${me.status}`);

const first = await request("POST", "/auth/refresh", {
  refreshToken: admin.refresh,
});
check("刷新成功 201", first.status === 201, `HTTP ${first.status}`);
check("返回新 access token", Boolean(first.json?.accessToken), "");
check(
  "refresh token 已轮换",
  Boolean(first.json?.refreshToken) && first.json.refreshToken !== admin.refresh,
  "",
);

const reused = await request("POST", "/auth/refresh", {
  refreshToken: admin.refresh,
});
check("重放旧 refresh 401", reused.status === 401, `HTTP ${reused.status}`);

const revokedFamily = await request("POST", "/auth/refresh", {
  refreshToken: first.json?.refreshToken,
});
check("重放后整族撤销 401", revokedFamily.status === 401, `HTTP ${revokedFamily.status}`);

const invalid = await request("POST", "/auth/refresh", {
  refreshToken: "not-a-real-token",
});
check("无效 refresh 401", invalid.status === 401, `HTTP ${invalid.status}`);

const second = await signIn(EMAIL, PASSWORD);
const signedOut = await request("POST", "/auth/sign-out", {
  refreshToken: second.refresh,
});
check("退出登录 204", signedOut.status === 204, `HTTP ${signedOut.status}`);
const afterSignOut = await request("POST", "/auth/refresh", {
  refreshToken: second.refresh,
});
check("退出后 refresh 401", afterSignOut.status === 401, `HTTP ${afterSignOut.status}`);

const suffix = Date.now();
const email = `refresh-user-${suffix}@example.com`;
const password = "refresh_user_2026";
const created = await request(
  "POST",
  "/users",
  { email, displayName: "刷新验收用户", password },
  admin.token,
);
check("准备测试用户 201", created.status === 201, `HTTP ${created.status}`);
const userId = created.json?.id;

const user = await signIn(email, password);
check("测试用户登录", Boolean(user.token && user.refresh), `HTTP ${user.res.status}`);

const newPassword = "refresh_user_new_2026";
const changed = await request(
  "POST",
  "/me/password",
  { currentPassword: password, newPassword },
  user.token,
);
check("修改密码 204", changed.status === 204, `HTTP ${changed.status}`);

const afterPassword = await request("POST", "/auth/refresh", {
  refreshToken: user.refresh,
});
check("改密后 refresh 401", afterPassword.status === 401, `HTTP ${afterPassword.status}`);

if (userId) {
  const cleanup = await request("DELETE", `/users/${userId}`, undefined, admin.token);
  check("清理测试用户 204", cleanup.status === 204, `HTTP ${cleanup.status}`);
}

if (failed > 0) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n刷新令牌验收通过");
