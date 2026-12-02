/**
 * 推荐菜/菜单一致性审计：tsx scripts/audit-content.ts
 *
 * 菜单是推荐菜价格和说明的唯一来源。这里确认每道推荐菜都能解析到菜单项，
 * 并提醒不要再把 price/note 抄回推荐菜（否则又会变成两处维护）。
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

const dir = "src/content/restaurants";
const errors: string[] = [];
const warnings: string[] = [];
let dishCount = 0;
let matched = 0;
let viaMenuName = 0;

for (const slug of readdirSync(dir)) {
  const file = join(dir, slug, "index.md");
  let data: any;
  try {
    const source = readFileSync(file, "utf8");
    const frontmatter = source.match(/^---\n([\s\S]*?)\n---/)?.[1];
    if (!frontmatter) continue;
    data = parseYaml(frontmatter);
  } catch {
    continue;
  }

  const menuItems = (data.menu ?? []).flatMap((group: any) => group.items ?? []);
  const menuByName = new Map<string, any>(menuItems.map((item: any) => [item.name, item]));

  for (const dish of data.dishes ?? []) {
    dishCount += 1;
    const names = [dish.menuName, dish.name].filter(Boolean) as string[];
    const entry = names.map((name) => menuByName.get(name)).find(Boolean);
    if (!entry) {
      errors.push(`${slug}：「${dish.name}」在菜单里找不到，补 menuName 或改正菜名`);
      continue;
    }
    matched += 1;
    if (dish.menuName) viaMenuName += 1;
    if (dish.price || dish.note) {
      warnings.push(`${slug}：「${dish.name}」仍写了 price/note，菜单已经是数据源，确认是否真的需要覆盖`);
    }
    if (dish.menuName && !menuByName.has(dish.menuName)) {
      errors.push(`${slug}：「${dish.name}」的 menuName「${dish.menuName}」不存在`);
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
if (warnings.length) console.warn(warnings.join("\n"));
console.log(`推荐菜/菜单审计：${matched}/${dishCount} 道解析成功，其中 ${viaMenuName} 道用 menuName`);
