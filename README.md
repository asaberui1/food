# 创智食单

上海创智学院周边的餐馆指南。一家一家吃过去，记录环境、菜单、人均和推荐菜。

- 线上地址：<https://asaberui1.github.io/food/>
- 技术栈：Astro 7 + TypeScript，零客户端框架，纯静态输出
- 设计底稿：[Ombra](https://github.com/xocothemes/ombra)（MIT，Andrei Alba），改造成多店指南结构

## 本地运行

```bash
npm install
npm run dev      # http://localhost:4321/food/
npm run build    # 输出到 dist/
npm run preview
```

> Node 需要 22.12 以上。

> 本地验证请用 `npm run build`。直接跑 `npx astro build` 不会执行 postbuild 里的搜索/店铺/账单审计和资产清理，不能代表可以部署。

## 两种记录方式

| `dining` | 适用 | 页面表现 |
| --- | --- | --- |
| `group`（多人聚餐） | 圆台面、点菜、能算人均的店 | 标注人均与「消费记录」 |
| `single`（单人餐） | 面馆、馄饨、快餐一类 | 不写人均，写「丰俭由人」，只列菜单 |

## 新增一家餐馆

1. 新建目录 `src/content/restaurants/<slug>/`，`slug` 用英文小写短横线（例如 `yunxi-jiujia`），它会成为详情页地址 `/restaurants/yunxi-jiujia/`。
2. 把照片放进这个目录：封面竖图横图都行，环境照 1–3 张，手机原图即可（构建时自动生成 AVIF/WebP 响应图）。
3. 新建 `index.md`：

```md
---
name: 云西酒家
cuisine: 本帮菜
dining: group
walkMinutes: 10
address: 建华路 38 号，菜市场后面的弄堂里
hours: 11:00–14:00，17:00–21:00
summary: 一句话推荐，会显示在卡片上。
cover: ./room-wide.webp

gallery:
  - src: ./room-door.webp
    alt: 包厢门口，浅蓝墙面配深色木门

dishes:
  # 价格和说明从菜单里的同名菜读取；只有名字对不上时才写 menuName
  - name: 椒盐排条
    image: ./paigu.webp

bills:
  - people: 2
    dishes: [椒盐排条, 白斩草鸡, 酒香草头]
    total: 93

tags: [本帮菜]
---

正文写备注，支持 Markdown，会显示在详情页的「备注」区块。
```

单人餐 + 扫码点餐的写法：

```md
---
name: 一碗勾馄面
cuisine: 面食
dining: single
address: 华发路 31 号，明丰新纪苑底商
summary: 馄饨和面一碗一碗下，一个人吃刚好，丰俭由人。
order:
  url: https://zzgfs.leshuazf.com/zzg-mini-order/code-restaurant.html?qrCodeNo=xxxx
  qr: ./order-qr.png
  note: 店内扫码点餐，菜单和价格以扫码页面为准。
---
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `name` | 是 | 店名 |
| `cuisine` | 是 | 品类；可用「、」分隔多个标签，如 `湘菜、徽菜、本帮菜` |
| `dining` | 否 | `group`（默认）/ `single` / `both`，决定是否显示人均 |
| `walkMinutes` | 否 | 从学院步行几分钟（纯数字），如 `10`；不填显示「待补充」 |
| `far` | 否 | 超出步行 20 分钟范围时填 `true`；卡片和详情显示「步行 20 分钟以外」，地图用蓝钉 |
| `address` | 是 | 地址 |
| `hours` | 否 | 营业时间 |
| `summary` | 是 | 一句话推荐 |
| `cover` | 否 | 封面图；不填则用店名占位块 |
| `gallery` | 否 | 环境照数组，每项 `src` + `alt` |
| `dishes` | 否 | 推荐菜数组，`name` 必填、`image` 可选；价格和说明只从菜单同名菜读取。菜单名不一致时用 `menuName` 指向菜单条目 |
| `menu` | 否 | 菜单分组，`title` + `items[]`（`name`、`price` 必填；`note` 会显示为菜名后的说明按钮，`image` 会显示为照片按钮）。菜单是推荐菜价格/说明的唯一数据源 |
| `bills` | 否 | 消费记录，可多条：`people`（人数）、`dishes`（菜名）、`total`（总价）；人均由它动态算出，不手写 |
| `added` | 否 | 收录日期，用于 RSS 排序 |
| `order` | 否 | 扫码点餐：`url`、`qr`（二维码图片）、`note`、`tip`（小提示） |
| `tags` | 否 | 自定义标签；筛选用的标签 = 品类 + 自定义标签 + 就餐方式 |

4. 删掉不需要的示例目录。

### 新增餐馆的收尾检查（CI 强制）

新店写完后按这些步骤过一遍，`npm run build` 的 `postbuild` 会自动跑地图、推荐菜/菜单、账单、价格和搜索自检；任何一项失败都会阻断部署。

1. **地图坐标**：从百度地图 POI 拿到 BD09MC 的 `x`、`y`，用现有算法换算成 WGS84：

   ```bash
   npm run geo -- 1352112932 362776274
   ```

   把输出的那一行补进 `scripts/map-render.py` 的 `SHOPS`，再重跑：

   ```bash
   python3 scripts/map-render.py /tmp/osm4k.xml
   ```

   同时会更新 `src/assets/map/pins.json` 和 `public/map/neighbourhood.svg`。坐标不要手填到 `pins.json`，重跑脚本会覆盖。

2. **菜单价格格式**：菜单的 `price`，除称重菜外只允许：

   - `¥18`
   - `¥18/20`、`¥108/148/188`（小份/大份、多个规格）
   - `¥20–50`（区间）
   - `¥8/两`、`¥100/斤`（称重）
   - `时价`

   不能写 `¥15/只`、`¥10/碗`、`¥5/根` 这类量词价。按只卖的小鲍鱼、扇贝，把「4只起售」写进菜名，价格仍写 `¥15`。

3. **搜索自检**：每道新菜必须能用自己的名字、全拼、首字母搜到；指定新店 slug 会额外跑「替换一个字」的模糊检查：

   ```bash
   npm run audit:shops -- <slug>
   npm run audit:content
   npm run audit:bills
   npm run test:prices
   ```

   审计会打印每道菜被谁压在后面、哪些两字菜名会被现有规则隐藏、同名菜是否重复。警告不一定错，但要逐条确认；地图、价格、自搜索、推荐菜/菜单映射、账单荤素分类失败都会直接报错。

4. **账单菜名分类**：账单里的菜名不再用关键字猜荤素，统一维护在 `src/data/bill-dish-kinds.json`。新增或修改账单菜名时补一行：

   ```json
   "面条辣子鸡": "meat"
   ```

   可选值：`pot`（锅）、`meat`（荤）、`veg`（素）、`soup`（汤）、`staple`（主食/点心）、`other`（其他）。漏写时 `npm run audit:bills` 会直接失败。

### 把点餐链接做成二维码

```bash
node scripts/qr-code.mjs "<点餐页 URL>" src/content/restaurants/<slug>/order-qr.png
```

## 改站点信息

- 站名、导航、邮箱、学校信息：`src/config/site.ts`
- 域名与子路径：`astro.config.mjs` 里的 `site` / `base`（当前部署在 `/food/`，链接前缀由 `src/lib/urls.ts` 统一处理）
- 首页文案：`src/pages/index.astro`
- 字体：中文用思源宋体（Noto Serif SC），只打包站里用到的字。`npm run build` 会自动先跑 `scripts/font-subset.mjs` 重新生成子集（需要联网，失败则沿用旧字体）；`npm run test:fonts` 会离线核对 `styles-fonts.css` 是否覆盖站内所有字，构建的 postbuild 和 CI 都会跑
- 分享卡：`npm run share` 会为每家店生成 `public/share/<slug>.jpg`（1080×1440，带二维码）。新增餐馆后跑一次。构建时用系统字体渲染，脚本会自动找 Noto Serif/Sans CJK SC；Arch 先装 `noto-fonts-cjk`，Debian/Ubuntu 装 `fonts-noto-cjk`，否则会直接报错而不是生成方块字。浏览器里的「自定义分享卡」用站内 webfont，不受系统字体影响；二维码在构建时编码成模块矩阵，前端直接画黑白格点，不再下载二维码 PNG
- RSS：每家店的 `updated` 是最近一次内容更新日期，`updateNote` 写本次改了什么；feed 的 `pubDate` 和排序用 `updated`，没有时回退 `added`，description 没有 `updateNote` 时回退 `summary`
- 搜索计时：在任意页面 URL 加 `?debug-search=1`，控制台会打印 `index:fetch`、`index:body`、`index:parse`、`engine:import`、`engine:build`、`search:query`、`search:render`、`input:to-render` 等分段耗时，同时挂到 `window.__searchPerf`
- 统计：`src/config/site.ts` 里填 `analytics.goatcounter`（GoatCounter 的站点代码）即可启用，留空不加载
- 颜色、字体、间距：`src/styles.css` 顶部的 CSS 变量

## 部署

推送到 `main` 后，GitHub Actions（`.github/workflows/deploy.yml`）自动构建并发布到 GitHub Pages。

仓库的 Pages 设置需为 **Source: GitHub Actions**。

### GitHub + Cloudflare 双部署

默认 GitHub 是主站，不设环境变量即可。Cloudflare 作为备份时，Worker assets 在根路径，canonical 仍指回 GitHub 的 `/food/`：

```bash
# Cloudflare 备份（Worker 根路径）
SITE_URL=https://asaberui1.github.io \
BASE_PATH=/ \
PUBLIC_CANONICAL_BASE=/food/ \
SHARE_SITE_URL=https://asaberui1.github.io/food \
DEPLOY_TARGET=cloudflare \
PUBLIC_NOINDEX=1 \
npm run build
```

GitHub 主站默认值：

```text
SITE_URL=https://asaberui1.github.io
BASE_PATH=/food
PUBLIC_CANONICAL_BASE=/food/
SHARE_SITE_URL=https://asaberui1.github.io/food
DEPLOY_TARGET=github
PUBLIC_NOINDEX=0
```

- `SITE_URL` 是 canonical/RSS/sitemap 的 origin
- `BASE_PATH` 是当前部署的实际路径
- `PUBLIC_CANONICAL_BASE` 是 canonical 路径；Cloudflare 根路径备份时仍填 `/food/`
- `SHARE_SITE_URL` 控制分享卡二维码
- `DEPLOY_TARGET=cloudflare` 会写入 `dist/_headers`；GitHub 不生成
- 搜索索引会在构建后生成 `dist/search-index/<hash>.json` 并改写 HTML
- Cloudflare 构建用 `wrangler.jsonc` 的 `assets.directory=./dist`；Pages 直接填输出目录 `dist`
- GitHub Actions 已接仓库 Variables：`SITE_URL`、`BASE_PATH`、`SHARE_SITE_URL`、`PUBLIC_NOINDEX`；`PUBLIC_CANONICAL_BASE` 默认跟随当前 base

## 目录结构

```
src/
├── assets/                 站点级图片（首页大图等）
├── components/             Nav / Footer / ShopCard / SeoHead
├── config/site.ts          站点配置
├── content/restaurants/    每家店一个目录
├── content.config.ts       内容集合的字段校验
├── layouts/BaseLayout.astro
├── lib/urls.ts             带 /food 前缀的链接工具
├── pages/
│   ├── index.astro         首页
│   ├── restaurants/        列表页 + [slug] 详情页
│   ├── about.astro
│   └── 404.astro
└── styles.css
```

## 许可

MIT，见 [LICENSE](./LICENSE)。设计底稿 Ombra 版权归 Andrei Alba 所有。
