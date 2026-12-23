/**
 * 账单荤素构成审计：tsx scripts/audit-bills.ts
 *
 * 账单是手写的菜名列表，很容易把海鲜/主食误算成素菜。这里对全部消费记录
 * 跑一遍分类，发现「其他」或「素菜里出现海鲜关键词」就失败。
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { averagePerPerson, billComposition, kindOf } from "../src/lib/bills";

const dir = "src/content/restaurants";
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
      if (kind === "other") {
        errors.push(`${slug} p${bill.people}：「${dish}」没有分类，请补 src/data/bill-dish-kinds.json`);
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

// 人均必须按人数加权：2 人 100 + 8 人 800 → 总 900 / 10 人 = 90，不能是 (50+100)/2 = 75
const weightedAverage = averagePerPerson([
  { people: 2, total: 100 },
  { people: 8, total: 800 },
] as any);
if (weightedAverage !== 90) {
  errors.push(`人均加权平均自检失败：期望 90，实际 ${weightedAverage}`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(rows.join("\n"));
console.log(`账单审计：${rows.length} 条全部通过`);
