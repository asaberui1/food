/** 构建前清空 dist，避免旧 hash 资产越积越多：node scripts/clean-dist.mjs */
import { rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
console.log("[clean] 已清空 dist");
