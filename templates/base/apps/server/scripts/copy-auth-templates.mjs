import { cp, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** tsc 不复制 .eta；构建后把认证页模板同步到 dist，运行/镜像都从这里读 */
const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "..", "src", "auth", "pages", "templates");
const target = join(
  here,
  "..",
  "dist",
  "apps",
  "server",
  "src",
  "auth",
  "pages",
  "templates",
);

await mkdir(dirname(target), { recursive: true });
await cp(source, target, { recursive: true });
console.log(`认证页模板已复制：${target}`);
