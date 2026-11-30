const currentBase = import.meta.env.BASE_URL;
const canonicalBase = (import.meta.env.PUBLIC_CANONICAL_BASE || currentBase).replace(/\/?$/, "/");

export const siteConfig = {
  name: "创智食单",
  title: "创智食单 · 上海创智学院周边餐馆指南",
  description:
    "上海创智学院周边的餐馆指南：一家一家吃过去，记下环境、菜单、人均和值得点的那一道菜。",
  locale: "zh_CN",
  defaultImage: "/og.jpg",
  /** canonical 路径：Cloudflare 备份在根路径时仍指向 GitHub 的 /food/ */
  canonicalBase,
  /** GitHub fallback 构建时设 PUBLIC_NOINDEX=1，避免和 Cloudflare 主站争收录 */
  noindex: import.meta.env.PUBLIC_NOINDEX === "1",
  nav: [
    { label: "首页", href: "/" },
    { label: "全部餐馆", href: "/restaurants/" },
    { label: "关于", href: "/about/" },
  ],
  // 学校信息：首页页脚与「关于」页展示，可按需修改
  school: {
    name: "上海创智学院",
    short: "创智学院",
    note: "以学院为圆心，步行二十分钟、骑车八分钟以内。",
  },
  // 投稿与纠错走 GitHub issue，邮箱暂时下线
  contact: {
    repo: "https://github.com/asaberui1/food",
    issue: "https://github.com/asaberui1/food/issues/new?template=restaurant.yml",
    issues: "https://github.com/asaberui1/food/issues",
  },
  // 统计：填 GoatCounter 的站点代码（如 "chuangzhi-shidan"）即可启用，留空不加载
  analytics: {
    goatcounter: "",
  },
  social: [
    { label: "GitHub", href: "https://github.com/asaberui1" },
  ],
  effects: {
    reveal: true,
  },
} as const;

export type SiteConfig = typeof siteConfig;
