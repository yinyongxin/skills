/**
 * 全局 RBAC 验收：admin 全权限、member 只读权限、越权写被拒绝。
 * 前置：server 启动、数据库已 seed。
 * 运行：`pnpm --filter @starter/server test:authz`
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
const adminToken = admin.json?.accessToken;
check("管理员登录", admin.status === 201 && Boolean(adminToken), `HTTP ${admin.status}`);

const adminMe = await request("GET", "/me", undefined, adminToken);
check("管理员角色为 admin", adminMe.json?.roles?.includes("admin"), JSON.stringify(adminMe.json?.roles));
check("管理员权限为通配", adminMe.json?.permissions?.includes("*"), JSON.stringify(adminMe.json?.permissions));

const suffix = Date.now();
const memberEmail = `authz-member-${suffix}@example.com`;
const memberPassword = "authz_member_2026";
const member = await request(
  "POST",
  "/users",
  {
    email: memberEmail,
    displayName: "权限验收成员",
    password: memberPassword,
    roleCodes: ["member"],
  },
  adminToken,
);
check("创建 member 201", member.status === 201, `HTTP ${member.status}`);
const memberId = member.json?.id;
check("member 返回角色", member.json?.roles?.[0]?.code === "member", JSON.stringify(member.json?.roles));

const login = await request("POST", "/auth/sign-in", {
  email: memberEmail,
  password: memberPassword,
});
const token = login.json?.accessToken;
check("成员登录", login.status === 201 && Boolean(token), `HTTP ${login.status}`);

const me = await request("GET", "/me", undefined, token);
check("成员角色为 member", me.json?.roles?.includes("member"), JSON.stringify(me.json?.roles));
check("成员不是通配权限", !me.json?.permissions?.includes("*"), JSON.stringify(me.json?.permissions));
check("成员有 user:read", me.json?.permissions?.includes("user:read"), "");

const listUsers = await request("GET", "/users", undefined, token);
check("成员可看成员列表 200", listUsers.status === 200, `HTTP ${listUsers.status}`);

const listRoles = await request("GET", "/roles", undefined, token);
check("成员可看角色列表 200", listRoles.status === 200, `HTTP ${listRoles.status}`);

const listFiles = await request("GET", "/files", undefined, token);
check("成员可看文件列表 200", listFiles.status === 200, `HTTP ${listFiles.status}`);

const createUser = await request(
  "POST",
  "/users",
  { email: `blocked-${suffix}@example.com`, password: "blocked_pwd_2026" },
  token,
);
check("成员创建成员 403", createUser.status === 403, `HTTP ${createUser.status}`);

const createRole = await request(
  "POST",
  "/roles",
  { code: `blocked${suffix}`, name: "越权角色", permissionCodes: [] },
  token,
);
check("成员创建角色 403", createRole.status === 403, `HTTP ${createRole.status}`);

const audit = await request("GET", "/audit-logs", undefined, token);
check("成员看审计 403", audit.status === 403, `HTTP ${audit.status}`);

const logs = await request("GET", "/logs", undefined, token);
check("成员看日志 403", logs.status === 403, `HTTP ${logs.status}`);

const adminAudit = await request("GET", "/audit-logs?page=1&pageSize=1", undefined, adminToken);
check("管理员看审计 200", adminAudit.status === 200, `HTTP ${adminAudit.status}`);

const adminLogs = await request("GET", "/logs?page=1&pageSize=1", undefined, adminToken);
check("管理员看日志 200", adminLogs.status === 200, `HTTP ${adminLogs.status}`);

if (memberId) {
  const cleanup = await request("DELETE", `/users/${memberId}`, undefined, adminToken);
  check("清理成员 204", cleanup.status === 204, `HTTP ${cleanup.status}`);
}

if (failed > 0) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n全局 RBAC 验收通过");
