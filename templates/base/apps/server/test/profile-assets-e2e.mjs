/**
 * 用户头像 / 个人背景验收：上传、签名读取、替换失效、类型校验、删除。
 * 前置：server 启动、数据库已 seed。
 * 运行：`pnpm --filter @starter/server test:assets`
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
const EMAIL = process.env.SEED_USER_EMAIL ?? "admin@example.com";
const PASSWORD = process.env.SEED_USER_PASSWORD ?? "seed_pwd_2026";

/** 1x1 PNG */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed++;
};

async function request(method, path, body, token) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // 二进制或空响应
  }
  return { status: res.status, json, text, headers: res.headers };
}

const imageForm = (type = "image/png", bytes = PNG) => {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type }), "avatar.png");
  return form;
};

const admin = await request("POST", "/auth/sign-in", {
  email: EMAIL,
  password: PASSWORD,
});
const adminToken = admin.json?.accessToken;
check("平台管理员登录", admin.status === 201 && Boolean(adminToken), `HTTP ${admin.status}`);

const suffix = Date.now();
const email = `asset-user-${suffix}@example.com`;
const password = "asset_user_2026";
const created = await request(
  "POST",
  "/users",
  { email, displayName: "图片验收用户", password },
  adminToken,
);
const userId = created.json?.id;
check("准备测试用户 201", created.status === 201 && Boolean(userId), `HTTP ${created.status}`);

const login = await request("POST", "/auth/sign-in", { email, password });
const token = login.json?.accessToken;
check("测试用户登录", login.status === 201 && Boolean(token), `HTTP ${login.status}`);

const me = await request("GET", "/me", undefined, token);
check("初始无头像", me.json?.avatarUrl === null, String(me.json?.avatarUrl));
check("初始无背景", me.json?.backgroundUrl === null, String(me.json?.backgroundUrl));

const uploaded = await request("PUT", "/me/assets/avatar", imageForm(), token);
check("上传头像 200", uploaded.status === 200, `HTTP ${uploaded.status}`);
check("类型为 avatar", uploaded.json?.kind === "avatar", uploaded.json?.kind ?? "");
check("大小正确", uploaded.json?.size === PNG.length, String(uploaded.json?.size));
const firstUrl = uploaded.json?.url;
check("返回签名 URL", Boolean(firstUrl?.includes("sig=")), firstUrl ?? "");

const fetched = await fetch(`${ORIGIN}${firstUrl}`);
check("签名 URL 可读 200", fetched.status === 200, `HTTP ${fetched.status}`);
check(
  "Content-Type 为图片",
  fetched.headers.get("content-type") === "image/png",
  fetched.headers.get("content-type") ?? "",
);
check(
  "inline + nosniff",
  fetched.headers.get("content-disposition") === "inline" &&
    fetched.headers.get("x-content-type-options") === "nosniff",
  fetched.headers.get("content-disposition") ?? "",
);
check(
  "浏览器私有缓存",
  fetched.headers.get("cache-control")?.includes("private") ?? false,
  fetched.headers.get("cache-control") ?? "",
);

const meAfter = await request("GET", "/me", undefined, token);
check("资料返回头像 URL", Boolean(meAfter.json?.avatarUrl), meAfter.json?.avatarUrl ?? "");

const replaced = await request("PUT", "/me/assets/avatar", imageForm(), token);
const secondUrl = replaced.json?.url;
check("替换头像 200", replaced.status === 200, `HTTP ${replaced.status}`);
check("旧 URL 失效 404", (await fetch(`${ORIGIN}${firstUrl}`)).status === 404);
check("新 URL 可读 200", (await fetch(`${ORIGIN}${secondUrl}`)).status === 200);

const forged = `${secondUrl.replace(/sig=[^&]+/, "sig=forged")}`;
check("伪造签名 404", (await fetch(`${ORIGIN}${forged}`)).status === 404);

const fake = new FormData();
fake.append("file", new Blob(["not an image"], { type: "image/png" }), "fake.png");
const fakeRes = await request("PUT", "/me/assets/avatar", fake, token);
check("伪装图片 400", fakeRes.status === 400, `HTTP ${fakeRes.status}`);

const wrongKind = await request("PUT", "/me/assets/logo", imageForm(), token);
check("非法类型 400", wrongKind.status === 400, `HTTP ${wrongKind.status}`);

const background = await request("PUT", "/me/assets/background", imageForm(), token);
check("上传背景 200", background.status === 200, `HTTP ${background.status}`);
check("类型为 background", background.json?.kind === "background", background.json?.kind ?? "");

const removed = await request("DELETE", "/me/assets/avatar", undefined, token);
check("删除头像 204", removed.status === 204, `HTTP ${removed.status}`);
check("删除后 URL 404", (await fetch(`${ORIGIN}${secondUrl}`)).status === 404);

const finalMe = await request("GET", "/me", undefined, token);
check("头像已清空", finalMe.json?.avatarUrl === null, String(finalMe.json?.avatarUrl));

const removeBg = await request("DELETE", "/me/assets/background", undefined, token);
check("删除背景 204", removeBg.status === 204, `HTTP ${removeBg.status}`);

if (userId) {
  const cleanup = await request("DELETE", `/users/${userId}`, undefined, adminToken);
  check("清理测试用户 204", cleanup.status === 204, `HTTP ${cleanup.status}`);
}

if (failed > 0) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log("\n头像 / 背景验收通过");
