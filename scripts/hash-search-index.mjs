/**
 * 给搜索索引生成内容哈希路径，并改写 dist 里的 HTML 引用。
 * 两个平台都受益：新内容 = 新 URL；Cloudflare 再配合 _headers 设 immutable。
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const DIST = "dist";
const INDEX = join(DIST, "search-index.json");

let source;
try {
  source = await readFile(INDEX);
} catch {
  console.error("[hash-index] 找不到 dist/search-index.json，先跑 npm run build");
  process.exit(1);
}

const hash = createHash("sha256").update(source).digest("hex").slice(0, 10);
const outDir = join(DIST, "search-index");
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, `${hash}.json`), source);

const htmlFiles = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.name.endsWith(".html")) htmlFiles.push(path);
  }
}
await walk(DIST);

const needle = /search-index\.json(?:\?v=[^"']*)?/g;
let changed = 0;
for (const file of htmlFiles) {
  const text = await readFile(file, "utf8");
  const replaced = text.replace(needle, `search-index/${hash}.json`);
  if (replaced !== text) {
    await writeFile(file, replaced);
    changed += 1;
  }
}

console.log(`[hash-index] ${hash}，改写 ${changed} 个 HTML 文件`);
