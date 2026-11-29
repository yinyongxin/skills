/**
 * 权限点目录验收：只读、分页、搜索；写接口不存在。
 * 运行：`pnpm --filter @starter/server test:permissions`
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

const admin = await request("POST", "/auth/sign-in", {
  email: EMAIL,
  password: PASSWORD,
});
const token = admin.json?.accessToken;
check("管理员登录", admin.status === 201 && Boolean(token), `HTTP ${admin.status}`);

const list = await request("GET", "/permissions?page=1&pageSize=100", undefined, token);
check("权限点列表 200", list.status === 200, `HTTP ${list.status}`);
check("包含 user:read", list.json?.items?.some((item) => item.code === "user:read"), "");
check("包含 audit:read", list.json?.items?.some((item) => item.code === "audit:read"), "");
check("包含 log:read", list.json?.items?.some((item) => item.code === "log:read"), "");

const search = await request(
  "GET",
  "/permissions?keyword=file&page=1&pageSize=10",
  undefined,
  token,
);
check("搜索命中文件权限", (search.json?.total ?? 0) >= 2, String(search.json?.total));

const first = list.json?.items?.[0];
const detail = await request("GET", `/permissions/${first?.id}`, undefined, token);
check("权限点详情 200", detail.status === 200, `HTTP ${detail.status}`);
check("详情 code 匹配", detail.json?.code === first?.code, detail.json?.code ?? "");

const create = await request(
  "POST",
  "/permissions",
  { code: "qa:test", name: "测试权限" },
  token,
);
check("写接口已移除（404/405）", create.status === 404 || create.status === 405, `HTTP ${create.status}`);

if (failed > 0) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n权限点目录验收通过");
