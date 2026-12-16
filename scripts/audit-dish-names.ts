/**
 * 推荐菜菜名/价格同排的省略号检查（构建期 warning）。
 *
 * 规则和前端一致：菜名与价格同字号，7 个字及以上或价格特殊/较长（超过 ¥xx
 * 的 3 个字符）间距放宽到 1em，否则 2em；字号下限 MIN_FONT_REM。这里按最窄的
 * 320px 手机卡片宽度估算，放不下就提示会在菜名末尾出现省略号，供人工决定是否
 * 缩短菜名或调整价格。
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import {
  dishCardGapEm,
  MIN_FONT_REM,
  REFERENCE_CAPTION_WIDTH_PX,
} from "../src/lib/dish-card-fit";

const ROOT_FONT_PX = 16;
const MIN_FONT_PX = MIN_FONT_REM * ROOT_FONT_PX;
const dir = "src/content/restaurants";
const warnings: string[] = [];

function isWide(ch: string): boolean {
  return /[\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/.test(ch);
}

function estimatedNameEm(name: string): number {
  return [...name].reduce((sum, ch) => sum + (isWide(ch) ? 1 : 0.62), 0);
}

function estimatedPriceEm(price: string): number {
  const chars = [...price];
  const glyphs = chars.reduce((sum, ch) => sum + (isWide(ch) ? 1 : 0.6), 0);
  return glyphs + Math.max(0, chars.length - 1) * 0.04;
}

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
    const names = [dish.menuName, dish.name].filter(Boolean) as string[];
    const entry = names.map((name) => menuByName.get(name)).find(Boolean);
    if (!entry) continue;
    const chars = [...dish.name].length;
    const gapEm = dishCardGapEm(chars, entry.price);
    const requiredPx =
      (estimatedNameEm(dish.name) + gapEm + estimatedPriceEm(entry.price)) * MIN_FONT_PX;
    if (requiredPx > REFERENCE_CAPTION_WIDTH_PX + 0.01) {
      warnings.push(
        `${slug}：「${dish.name}」（${entry.price}，${chars} 字）在 320px 宽下最小字号 ${MIN_FONT_PX.toFixed(1)}px 仍放不下，预计菜名末尾会出现省略号`,
      );
    }
  }
}

if (warnings.length) {
  console.warn(`推荐菜字号提醒：${warnings.length} 道在 320px 宽下预计出现省略号，请人工处理：`);
  for (const warning of warnings) console.warn(`  - ${warning}`);
} else {
  console.log("推荐菜字号审计：全部菜名在 320px 宽下可完整显示");
}
