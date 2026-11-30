import { siteConfig } from "../config/site";

/** 当前页面的 canonical 路径：当前 base 与规范站 base 可以不同（Cloudflare 根路径备份 -> GitHub /food/） */
export function canonicalPath(pathname: string): string {
  const currentBase = import.meta.env.BASE_URL;
  if (!pathname.startsWith(currentBase)) return pathname;
  return `${siteConfig.canonicalBase}${pathname.slice(currentBase.length)}`;
}
