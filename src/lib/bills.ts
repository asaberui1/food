import type { CollectionEntry } from "astro:content";
import dishKinds from "../data/bill-dish-kinds.json";

export type Bill = CollectionEntry<"restaurants">["data"]["bills"][number];

export type DishKind = "pot" | "soup" | "meat" | "veg" | "staple" | "other";

/**
 * 账单菜名 → 分类，显式维护在 src/data/bill-dish-kinds.json。
 * 不靠关键字猜：像「面条辣子鸡」「鸡汁拌面」这种名字里既有主食词又有荤菜词，
 * 正则一定会误判；新增账单菜名时补一行分类即可，audit:bills 会检查漏项。
 */
const KINDS = dishKinds as Record<string, DishKind>;

const NUMERALS = [
  "零",
  "一",
  "两",
  "三",
  "四",
  "五",
  "六",
  "七",
  "八",
  "九",
  "十",
  "十一",
  "十二",
  "十三",
  "十四",
  "十五",
  "十六",
  "十七",
  "十八",
  "十九",
  "二十",
];

function numeral(count: number): string {
  return NUMERALS[count] ?? String(count);
}

export function kindOf(dish: string): DishKind {
  return KINDS[dish] ?? "other";
}

/** 把一次消费的菜名归成「几锅几荤几素几汤几主食」 */
export function billComposition(bill: Bill): string {
  const counts = { pot: 0, meat: 0, veg: 0, soup: 0, staple: 0, other: 0 };
  for (const dish of bill.dishes) counts[kindOf(dish)] += 1;

  const parts: string[] = [];
  if (counts.pot) parts.push(`${numeral(counts.pot)}锅`);
  if (counts.meat) parts.push(`${numeral(counts.meat)}荤`);
  if (counts.veg) parts.push(`${numeral(counts.veg)}素`);
  if (counts.soup) parts.push(`${numeral(counts.soup)}汤`);
  if (counts.staple) parts.push(`${numeral(counts.staple)}主食/点心`);
  if (counts.other) parts.push(`${numeral(counts.other)}其他`);
  return parts.join("") || "—";
}

/** 账单里同名的菜可能点了多份，展示时合并成「菜名 ×2」 */
export function billDishList(bill: Bill): string {
  const counts = new Map<string, number>();
  for (const dish of bill.dishes) counts.set(dish, (counts.get(dish) ?? 0) + 1);
  return [...counts]
    .map(([dish, count]) => (count > 1 ? `${dish} ×${count}` : dish))
    .join("、");
}

export function billPerPerson(bill: Bill): number {
  return Math.round(bill.total / bill.people);
}

/**
 * 人均按所有消费记录加权折算：总消费金额 ÷ 总用餐人数。
 * 不能对每次消费的「人均」再取简单平均，否则 2 人的小桌会和 10 人的聚餐等权，
 * 人头少、人均高的记录会把整体人均拉偏。
 */
export function averagePerPerson(bills: Bill[]): number | null {
  if (!bills.length) return null;
  const totalSpend = bills.reduce((sum, bill) => sum + bill.total, 0);
  const totalPeople = bills.reduce((sum, bill) => sum + bill.people, 0);
  if (totalPeople <= 0) return null;
  return Math.round(totalSpend / totalPeople);
}

/** 卡片和详情页上的「人均」文案 */
export function priceLabel(shop: CollectionEntry<"restaurants">): string {
  const average = averagePerPerson(shop.data.bills);
  if (average) return `人均约 ¥${average}`;
  return shop.data.dining === "single" ? "丰俭由人" : "待补充";
}
