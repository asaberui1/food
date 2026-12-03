/**
 * 账单荤素构成审计：tsx scripts/audit-bills.ts
 *
 * 账单是手写的菜名列表，很容易把海鲜/主食误算成素菜。这里对全部消费记录
 * 跑一遍分类，发现「其他」或「素菜里出现海鲜关键词」就失败。
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { billComposition, kindOf } from "../src/lib/bills";

const dir = "src/content/restaurants";
const SEAFOOD = /(蜇|蛤|蚬|蛏|蚝|牡蛎|鱿|墨鱼|章鱼|海参|鲍|贝|虾|蟹|鱼|螺)/;
const errors: string[] = [];
const rows: string[] = [];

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
  for (const bill of data.bills ?? []) {
    for (const dish of bill.dishes ?? []) {
      const kind = kindOf(dish);
      if (kind === "other") errors.push(`${slug} p${bill.people}：「${dish}」无法归类，请补关键词或 OVERRIDES`);
      if (kind === "veg" && SEAFOOD.test(dish)) {
        errors.push(`${slug} p${bill.people}：「${dish}」被算成素菜，但看起来是海鲜`);
      }
    }
    rows.push(`${slug} p${bill.people}：${billComposition(bill)}`);
  }
}

const expectedRows: [string, string][] = [
  ["yunxi-jiujia p10", "十四荤三素一汤两主食/点心"],
  // 鸡汁拌面和两份鸡粥都是主食，不能被「鸡」判成荤菜
  ["xiaominhang-jizhou p2", "一荤一素三主食/点心"],
];
for (const [prefix, expected] of expectedRows) {
  const row = rows.find((line) => line.startsWith(`${prefix}：`));
  if (row !== `${prefix}：${expected}`) {
    errors.push(`${prefix} 期望「${expected}」，实际「${row ?? "没有找到"}」`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(rows.join("\n"));
console.log(`账单审计：${rows.length} 条全部通过`);
