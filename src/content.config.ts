import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * 每家餐馆一个目录：src/content/restaurants/<slug>/index.md
 * 照片放在同一目录下，用相对路径引用（./cover.jpg）。
 *
 * dining 区分两种记录方式：
 * - group  多人聚餐：记人均 / 实际消费
 * - single 单人餐：不记人均，只列菜单，丰俭由人
 * - both   两种吃法都有
 */
const restaurants = defineCollection({
  loader: glob({
    pattern: "**/index.md",
    base: "./src/content/restaurants",
    generateId: ({ entry }) => entry.replace(/\/index\.md$/, ""),
  }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      cuisine: z.string(),
      dining: z.enum(["group", "single", "both"]).default("group"),
      /** 从学院大门步行过去大约几分钟 */
      walkMinutes: z.number().int().positive().optional(),
      /** 超出步行 20 分钟范围、开车/骑车更合适的店 */
      far: z.boolean().default(false),
      address: z.string(),
      hours: z.string().default(""),
      summary: z.string(),
      cover: image().optional(),
      gallery: z.array(z.object({ src: image(), alt: z.string() })).default([]),
      /** 推荐菜最多 5 道，多了页面撑不住；照片和「菜单里标橙」是两回事 */
      dishes: z
        .array(
          z.object({
            name: z.string(),
            /** 菜单项名称和推荐菜名不一致时，指向菜单里的对应条目 */
            menuName: z.string().optional(),
            /** 价格和说明只从菜单条目读取，推荐菜不再单独保存 */
            image: image().optional(),
            /** 同一道菜的多张照片，按顺序展示，第一张作缩略图；单张图继续用 image */
            images: z.array(image()).optional(),
          }),
        )
        .max(5, "推荐菜最多 5 道")
        .default([]),
      /**
       * 菜单总说明：只写看菜单时需要解释的事（菜名写法、份量、促销话术这类），
       * 属于解释性文字，不是必填项，没有明确要说明的就不要加。
       */
      menuNote: z.string().optional(),
      menu: z
        .array(
          z.object({
            title: z.string(),
            note: z.string().optional(),
            items: z.array(
              z.object({
                name: z.string(),
                price: z.string(),
                note: z.string().optional(),
                /** 有图就在菜单里标橙，点一下看大图；不算推荐菜 */
                image: image().optional(),
                /** 多张照片：菜单行显示 xN 角标，点开后灯箱可切换 */
                images: z.array(image()).optional(),
              }),
            ),
          }),
        )
        .default([]),
      /** 多人聚餐的实际消费记录，可记多次；人均与荤素构成都由它算出来 */
      bills: z
        .array(
          z.object({
            people: z.number().int().positive(),
            dishes: z.array(z.string()).min(1),
            total: z.number().positive(),
          }),
        )
        .default([]),
      /** 店家的扫码点餐入口（微信/支付宝小程序，网页端打不开） */
      order: z
        .object({
          /** 小程序链接（网页端打不开，有二维码时可以不填） */
          url: z.string().url().optional(),
          qr: image().optional(),
          note: z.string().optional(),
          tip: z.string().optional(),
        })
        .optional(),
      /** 收录日期，只用于记录最早收录时间 */
      added: z.string().optional(),
      /** 最近一次内容更新日期，RSS 的 pubDate/排序用它 */
      updated: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "updated 要写成 YYYY-MM-DD")
        .optional(),
      /** RSS 里的「本次更新」一句话；没有就回退到 summary */
      updateNote: z.string().optional(),
      tags: z.array(z.string()).default([]),
    }),
});

export const collections = { restaurants };
