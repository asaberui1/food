/**
 * 菜单价格的轻量解析。
 *
 * 价格可能是「¥98–208」这种区间，也可能是「¥18/小份」「¥31.8/斤」这种
 * 分档/称重写法。这里只负责把一段价格文本里所有数字取出来，单位换算和
 * 展示含义仍由菜单原文表达；分组区间用首尾数字取最小/最大值。
 */
export function priceNumbers(price: string): number[] {
  return price.split("/").flatMap((part) => {
    // 跳过 500克、1kg、250ml 这类单位，它们不是价格
    if (/(克|kg|ml|升)/i.test(part)) return [];
    return [...part.matchAll(/\d+(?:\.\d+)?/g)]
      .map((match) => Number(match[0]))
      .filter((value) => Number.isFinite(value) && value > 0);
  });
}
