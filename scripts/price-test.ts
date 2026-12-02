/**
 * 价格解析回归测试：tsx scripts/price-test.ts
 *
 * 重点防「¥20–50 被只取成 20」这一类区间上限丢失的回归。
 */
import { priceNumbers } from "../src/lib/prices";

const cases: [string, number[]][] = [
  ["¥20–50", [20, 50]],
  ["¥98–208", [98, 208]],
  ["¥8/20", [8, 20]],
  ["¥23/25/28", [23, 25, 28]],
  ["¥31.8/斤", [31.8]],
  ["¥5/两", [5]],
  ["时价", []],
  ["¥18/小份", [18]],
  ["¥500克", []],
];

let failed = 0;
for (const [input, expected] of cases) {
  const actual = priceNumbers(input);
  const ok = actual.length === expected.length && actual.every((value, index) => value === expected[index]);
  if (!ok) {
    failed += 1;
    console.error(`FAIL ${JSON.stringify(input)} -> ${JSON.stringify(actual)}，期望 ${JSON.stringify(expected)}`);
  }
}
if (failed) process.exit(1);
console.log(`价格解析：${cases.length} 个用例全部通过`);
