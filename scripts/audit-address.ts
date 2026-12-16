/**
 * 地址格式审计：address 统一写「xx路 xx号」或「xx街 xx号」，不带补充说明。
 * 地址附近的补充信息交给地图悬浮窗或正文，不再塞进 address 字段。
 *
 *   tsx scripts/audit-address.ts
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

const DIR = "src/content/restaurants";
const PATTERN = /^[\u4e00-\u9fa5]+(?:路|街|大道) \d+ 号$/;

const errors: string[] = [];
let checked = 0;

for (const slug of readdirSync(DIR).sort()) {
  const file = join(DIR, slug, "index.md");
  let source: string;
  try {
    source = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  const frontmatter = source.match(/^---\n([\s\S]*?)\n---/)?.[1];
  if (!frontmatter) continue;
  const data = parseYaml(frontmatter) as { address?: unknown };
  checked += 1;
  const address = typeof data.address === "string" ? data.address.trim() : "";
  if (!PATTERN.test(address)) {
    errors.push(`${slug}: address 应为「xx路 xx号」格式，当前是「${String(data.address ?? "")}」`);
  }
}

if (errors.length > 0) {
  console.error("地址格式审计未通过：");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`地址审计：${checked} 家地址全部符合「xx路 xx号」格式`);
