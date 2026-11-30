import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import { siteConfig } from "../config/site";

export async function GET(context: { site: URL }) {
  const shops = (await getCollection("restaurants")).sort((a, b) => {
    const left = a.data.updated ?? a.data.added ?? "";
    const right = b.data.updated ?? b.data.added ?? "";
    return right.localeCompare(left) || a.data.name.localeCompare(b.data.name, "zh");
  });

  // lastBuildDate 用最新一条内容日期，不用构建时刻；否则每次无关构建都会让订阅器以为 feed 变了
  const lastUpdated = shops.reduce((latest, shop) => {
    const date = shop.data.updated ?? shop.data.added ?? "";
    return date > latest ? date : latest;
  }, "");

  return rss({
    title: siteConfig.name,
    description: siteConfig.description,
    site: new URL(siteConfig.canonicalBase, context.site),
    items: shops.map((shop) => {
      const link = new URL(
        `${siteConfig.canonicalBase}restaurants/${shop.id}/`,
        context.site,
      ).toString();
      const date = shop.data.updated ?? shop.data.added;
      const note = shop.data.updateNote?.trim() || shop.data.summary;

      return {
        title: shop.data.name,
        description: `${note} 地址：${shop.data.address}`,
        link,
        // 同一家店始终用同一个 URL 作为 guid，更新时不会变成新条目
        guid: link,
        pubDate: date ? new Date(date) : new Date(),
      };
    }),
    customData: `<language>zh-cn</language><lastBuildDate>${new Date(
      lastUpdated || Date.now(),
    ).toUTCString()}</lastBuildDate>`,
  });
}
