/** 搜索索引结构版本；schema 变化时只改这里。 */
export const SEARCH_INDEX_VERSION = 11;

/** 索引 URL；构建后由 scripts/hash-search-index.mjs 改写成内容哈希路径。 */
export function searchIndexUrl(base: string): string {
  return `${base}search-index.json?v=${SEARCH_INDEX_VERSION}`;
}
