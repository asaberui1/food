import { siteConfig } from "../config/site";

export function GET({ site }: { site?: URL }) {
  const origin = site ?? new URL("http://localhost:4321");
  const base = siteConfig.canonicalBase;
  const sitemap = new URL(`${base}sitemap-index.xml`, origin);

  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap.href}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
