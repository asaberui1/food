import { normalizeText } from "./normalize";
import { canonicalize } from "./synonyms";
import type { PreparedDish, PreparedSearchData, SearchData } from "./types";

/**
 * 索引为了省体积不存 norm/canon；建 Fuse 前在这里补回来。
 * 只依赖站内已有的 normalize/canonicalize，不引入 pinyin-pro。
 */
export function hydrateSearchData(data: SearchData): PreparedSearchData {
  const dishes: PreparedDish[] = data.dishes.map((dish) => {
    const norm = normalizeText(dish.name);
    return { ...dish, norm, canon: canonicalize(norm) };
  });

  return { ...data, dishes };
}
