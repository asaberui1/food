import { siteConfig } from "../config/site";

/** PWA manifest 跟随当前部署的 base，GitHub /food/ 与 Cloudflare 根路径都能用 */
export function GET() {
  const base = import.meta.env.BASE_URL;
  const manifest = {
    name: siteConfig.name,
    short_name: "食单",
    description: siteConfig.description,
    start_url: base,
    scope: base,
    display: "standalone",
    background_color: "#17130f",
    theme_color: "#17130f",
    icons: [
      { src: "logo-192.png", sizes: "192x192", type: "image/png" },
      { src: "logo-512.png", sizes: "512x512", type: "image/png" },
      { src: "logo-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };

  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
