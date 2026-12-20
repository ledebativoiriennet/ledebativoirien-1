import { prisma } from "@/lib/prisma";
import { SITE_URL, escapeXml } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Sitemap Google Actualités : uniquement les articles des dernières 48 heures. */
export async function GET() {
  const now = new Date();
  const articles = await prisma.article.findMany({
    where: { publishedAt: { gte: new Date(now.getTime() - 48 * 60 * 60 * 1000), lte: now } },
    select: { slug: true, title: true, publishedAt: true },
    orderBy: { publishedAt: "desc" },
    take: 1000,
  });

  const urls = articles.map((a) => `
  <url>
    <loc>${escapeXml(`${SITE_URL}/article/${a.slug}`)}</loc>
    <news:news>
      <news:publication><news:name>Le Débat Ivoirien</news:name><news:language>fr</news:language></news:publication>
      <news:publication_date>${a.publishedAt!.toISOString()}</news:publication_date>
      <news:title>${escapeXml(a.title)}</news:title>
    </news:news>
  </url>`).join("");

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">${urls}
</urlset>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } }
  );
}
