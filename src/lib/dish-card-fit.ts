/**
 * 推荐菜卡片里「菜名 + 价格」同排的排版规则（构建期审计与前端脚本共用）。
 *
 * 菜名和价格使用同一个字号；7 个字及以上的菜名，或者价格格式特殊/较长
 *（超过常见的「¥xx」3 个字符，如 ¥148、¥8/两、¥16/18），允许把菜名和价格
 * 之间的最小间距从 2em 放宽到 1em。字号缩到 MIN_FONT_REM 仍放不下时，由 CSS
 * 在菜名末尾显示省略号；构建期会为这种情况输出 warning 供人工处理。
 */
export const LONG_NAME_CHARS = 7;
export const GAP_EM_NORMAL = 2;
export const GAP_EM_LONG = 1;
export const MIN_FONT_REM = 0.45;

export function dishCardGapEm(charCount: number, price = ""): number {
  const longName = charCount >= LONG_NAME_CHARS;
  const specialPrice = Array.from(price).length > 3;
  return longName || specialPrice ? GAP_EM_LONG : GAP_EM_NORMAL;
}

/**
 * 320px 宽手机、3 列网格、卡片内边距 0.3rem 时 caption 的可用宽度（px）。
 * 构建期判断省略号风险用；实际浏览器里脚本会按实时 clientWidth 计算。
 */
export const REFERENCE_CAPTION_WIDTH_PX = 75.2;
