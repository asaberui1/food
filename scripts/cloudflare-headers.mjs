/** 只在 Cloudflare 构建时把 _headers 放进 dist；GitHub Pages 不生成这个文件。 */
import { copyFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

if (process.env.DEPLOY_TARGET !== "cloudflare") process.exit(0);

const target = "dist/_headers";
await mkdir(dirname(target), { recursive: true });
await copyFile("deploy/cloudflare/_headers", target);
console.log("[cloudflare] 已写入 dist/_headers");
