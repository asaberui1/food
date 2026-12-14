/**
 * 基于构建产物生成资产清单，只删除“未被引用且与源图字节完全相同”的
 * Astro 原始尺寸副本：node scripts/prune-dist.mjs
 *
 * 不靠猜文件名/正则删除页面资源；HTML 用 parse5 解析，CSS/JS/JSON/SVG
 * 分别提取引用。删除条件还要求文件 hash 与 src 里的源图完全一致，因此
 * 即使某个引用扫描漏了，也不会误删 Astro 生成出来的响应式图片。
 */
import { createHash } from "node:crypto";
import { readdir, readFile, stat, unlink, writeFile, mkdir } from "node:fs/promises";
import { join, posix, relative } from "node:path";
import { parse } from "parse5";

const DIST = "dist";
const ASTRO = join(DIST, "_astro");
const IMAGE = /\.(?:webp|avif|jpe?g|png)$/i;
const TEXT = /\.(?:html|css|js|json|xml|webmanifest|svg|txt)$/i;
const BASE = (process.env.BASE_PATH ?? "/food").replace(/\/$/, "");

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

const hash = async (path) => createHash("sha256").update(await readFile(path)).digest("hex");

const refs = new Set();
let dynamicJs = false;

const addUrl = (value, baseFile) => {
  const raw = value.trim().split(/[?#]/)[0];
  if (!raw || raw.startsWith("data:") || /^https?:/i.test(raw)) return;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {}
  let path = decoded;
  if (path.startsWith(`${BASE}/`)) path = path.slice(BASE.length + 1);
  else if (path.startsWith("/")) path = path.slice(1);
  else path = posix.normalize(posix.join(posix.dirname(baseFile), path));
  if (path.startsWith("_astro/")) refs.add(path);
};

const addSrcset = (value, baseFile) => {
  for (const part of value.split(",")) {
    const url = part.trim().split(/\s+/)[0];
    if (url) addUrl(url, baseFile);
  }
};

const visitHtml = (node, baseFile) => {
  // 内联 JSON（例如地图小卡的店招地址）不在属性里，也要纳入清单
  const inlineText = (node.childNodes ?? [])
    .filter((child) => child.nodeName === "#text")
    .map((child) => child.value ?? "")
    .join("");
  for (const match of inlineText.matchAll(/(?:\/food)?\/(_astro\/[A-Za-z0-9._-]+\.(?:webp|avif|jpe?g|png))/g)) {
    addUrl(`/${match[1]}`, baseFile);
  }

  for (const attr of node.attrs ?? []) {
    if (["src", "href", "poster", "data-full", "data-thumb", "data-src"].includes(attr.name)) {
      addUrl(attr.value, baseFile);
    } else if (["srcset", "imagesrcset"].includes(attr.name)) {
      addSrcset(attr.value, baseFile);
    } else if (attr.name === "style") {
      for (const match of attr.value.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) addUrl(match[2], baseFile);
    }
  }
  for (const child of node.childNodes ?? []) visitHtml(child, baseFile);
};

const addJson = (value, baseFile) => {
  if (typeof value === "string") {
    if (value.includes("_astro/")) addUrl(value, baseFile);
  } else if (Array.isArray(value)) {
    for (const item of value) addJson(item, baseFile);
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) addJson(item, baseFile);
  }
};

if (!(await exists(DIST))) process.exit(0);

for (const file of await walk(DIST)) {
  if (!TEXT.test(file)) continue;
  const rel = relative(DIST, file);
  const text = await readFile(file, "utf8");

  if (file.endsWith(".html")) {
    visitHtml(parse(text), rel);
  } else if (file.endsWith(".css")) {
    for (const match of text.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) addUrl(match[2], rel);
  } else if (file.endsWith(".js")) {
    for (const match of text.matchAll(/["'`]([^"'`]*_astro\/[^"'`]+)["'`]/g)) addUrl(match[1], rel);
    // 动态拼出来的 _astro 路径无法进清单；宁可放弃本次删除
    if (/`[^`]*_astro\/\$\{|["'][^"']*_astro\/["']\s*\+/.test(text)) dynamicJs = true;
  } else if (file.endsWith(".json")) {
    try {
      addJson(JSON.parse(text), rel);
    } catch {}
  } else if (file.endsWith(".svg") || file.endsWith(".xml") || file.endsWith(".webmanifest")) {
    for (const match of text.matchAll(/(?:href|xlink:href|src)=["']([^"']+)["']/g)) addUrl(match[1], rel);
  }
}

await mkdir(".astro", { recursive: true });
await writeFile(
  ".astro/asset-manifest.json",
  JSON.stringify({ generatedAt: new Date().toISOString(), dynamicJs, assets: [...refs].sort() }, null, 2),
);

if (dynamicJs) {
  console.log("[prune] JS 里有动态拼接的 _astro 路径，跳过删除");
  process.exit(0);
}

// 源图 hash 清单：只有和源图字节完全相同的未引用副本才删
const sourceHashes = new Map();
for (const dir of ["src/content", "src/assets"]) {
  if (!(await exists(dir))) continue;
  for (const file of await walk(dir)) {
    if (IMAGE.test(file)) sourceHashes.set(await hash(file), file);
  }
}

let removed = 0;
let bytes = 0;
for (const file of await walk(ASTRO)) {
  if (!IMAGE.test(file)) continue;
  const rel = relative(DIST, file);
  if (refs.has(rel)) continue;
  if (!sourceHashes.has(await hash(file))) continue;
  const info = await stat(file);
  await unlink(file);
  removed += 1;
  bytes += info.size;
}

console.log(
  `[prune] manifest 引用 ${refs.size} 个资源；删除 ${removed} 个源图副本，释放 ${(bytes / 1024 / 1024).toFixed(1)}MB`,
);
