/**
 * 从 public/logo-512.png 生成页面用的小尺寸 logo：node scripts/logo-variants.mjs
 *
 * 页面上的 logo 只显示 44–176px，不需要每次都下载 512px PNG。PNG 原图继续
 * 留给 manifest / apple-touch-icon（安装到主屏时才会用到）。
 */
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const source = "public/logo-512.png";
const sizes = [96, 192, 384];
const input = await readFile(source);

for (const width of sizes) {
  const image = sharp(input).resize({ width, withoutEnlargement: true });
  await writeFile(`public/logo-${width}.webp`, await image.clone().webp({ quality: 86 }).toBuffer());
  await writeFile(`public/logo-${width}.avif`, await image.clone().avif({ quality: 58, effort: 4 }).toBuffer());
}

console.log(`logo 变体：${sizes.join(" / ")} px（WebP + AVIF）`);
