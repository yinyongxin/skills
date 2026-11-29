/**
 * 全局角色验收：列表 / 选项 / 创建 / 更新权限 / 删除 / 内置角色保护。
 * 运行：`pnpm --filter @starter/server test:roles`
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

const list = await request("GET", "/roles?page=1&pageSize=50", undefined, token);
check("角色列表 200", list.status === 200, `HTTP ${list.status}`);
const adminRole = list.json?.items?.find((role) => role.code === "admin");
check("存在 admin 角色", Boolean(adminRole), "");
check("admin 为内置", adminRole?.isSystem === true, String(adminRole?.isSystem));
check("admin 权限数 > 0", (adminRole?.permissionCount ?? 0) > 0, String(adminRole?.permissionCount));

const options = await request("GET", "/roles/options", undefined, token);
check("角色选项 200", options.status === 200, `HTTP ${options.status}`);
check(
  "选项包含 admin/member",
  ["admin", "member"].every((code) => options.json?.some((role) => role.code === code)),
  JSON.stringify(options.json?.map((role) => role.code)),
);

const suffix = Date.now();
const code = `qa${suffix}`;
const created = await request(
  "POST",
  "/roles",
  {
    code,
    name: "QA 验收角色",
    description: "临时角色",
    permissionCodes: ["user:read", "file:read"],
  },
  token,
);
check("创建角色 201", created.status === 201, `HTTP ${created.status}`);
const roleId = created.json?.id;
check("权限已写入", created.json?.permissionCodes?.includes("user:read"), JSON.stringify(created.json?.permissionCodes));

const duplicate = await request(
  "POST",
  "/roles",
  { code, name: "重复角色", permissionCodes: [] },
  token,
);
check("重复 code 409", duplicate.status === 409, `HTTP ${duplicate.status}`);

const updated = await request(
  "PATCH",
  `/roles/${roleId}`,
  { name: "QA 验收角色（改）", permissionCodes: ["role:read"] },
  token,
);
check("更新角色 200", updated.status === 200, `HTTP ${updated.status}`);
check("权限已替换", updated.json?.permissionCodes?.length === 1 && updated.json.permissionCodes[0] === "role:read", JSON.stringify(updated.json?.permissionCodes));

const badPermission = await request(
  "PATCH",
  `/roles/${roleId}`,
  { permissionCodes: ["not:exists"] },
  token,
);
check("未知权限点 400", badPermission.status === 400, `HTTP ${badPermission.status}`);

const systemDelete = await request("DELETE", `/roles/${adminRole?.id}`, undefined, token);
check("内置角色不可删 400", systemDelete.status === 400, `HTTP ${systemDelete.status}`);

const removed = await request("DELETE", `/roles/${roleId}`, undefined, token);
check("删除自定义角色 204", removed.status === 204, `HTTP ${removed.status}`);

const missing = await request("GET", `/roles/${roleId}`, undefined, token);
check("删除后 404", missing.status === 404, `HTTP ${missing.status}`);

if (failed > 0) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n全局角色验收通过");
