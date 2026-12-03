/**
 * 清掉 dist/_astro 里没有被任何构建产物引用的图片：node scripts/prune-dist.mjs
 *
 * Astro 会为 content image 生成原始尺寸副本，历次构建的旧 hash 也不会自动
 * 消失。这些文件不会被页面请求，但会白白增大 dist 和 Pages artifact。
 *
 * 只处理 _astro 下的图片，不动 JS/CSS/字体/source；引用扫描覆盖 HTML、CSS、
 * JS、JSON、XML、webmanifest 里的 src/srcset/data-full/url(...)。
 */
import { readdir, readFile, stat, unlink } from "node:fs/promises";
import { join, relative } from "node:path";

const DIST = "dist";
const ASSET_DIR = join(DIST, "_astro");
const IMAGE = /\.(?:webp|avif|jpe?g|png)$/i;
const TEXT = /\.(?:html|css|js|json|xml|webmanifest|txt)$/i;
const REF = /_astro\/[A-Za-z0-9._-]+\.(?:webp|avif|jpe?g|png)/g;

const exists = async (path) => {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
};

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
};

if (!(await exists(DIST))) process.exit(0);

const referenced = new Set();
for (const file of await walk(DIST)) {
  if (!TEXT.test(file)) continue;
  const text = await readFile(file, "utf8");
  for (const match of text.matchAll(REF)) referenced.add(match[0]);
}

if (referenced.size < 50) {
  console.error(`[prune] 只扫描到 ${referenced.size} 个 _astro 图片引用，结果不可信，跳过删除`);
  process.exit(1);
}

if (!(await exists(ASSET_DIR))) process.exit(0);

let removed = 0;
let bytes = 0;
for (const entry of await readdir(ASSET_DIR, { withFileTypes: true })) {
  if (!entry.isFile() || !IMAGE.test(entry.name)) continue;
  const rel = relative(DIST, join(ASSET_DIR, entry.name));
  if (referenced.has(rel)) continue;
  const path = join(ASSET_DIR, entry.name);
  const info = await stat(path);
  await unlink(path);
  removed += 1;
  bytes += info.size;
}

console.log(
  `[prune] 删除 ${removed} 个未引用图片，释放 ${(bytes / 1024 / 1024).toFixed(1)}MB`,
);
