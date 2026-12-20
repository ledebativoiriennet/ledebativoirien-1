import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";

// Généré à la demande : pas d'accès à la base pendant le build
export const dynamic = "force-dynamic";

const STATIC_PATHS = [
  "/en-continu", "/depeches", "/confidentiels", "/archives", "/marketplace", "/economie/dashboard", "/communiques",
  "/emplois", "/necrologie", "/caricatures", "/titrologie", "/redaction", "/abonnement", "/annonceurs",
  "/offres-entreprises", "/contact", "/mentions-legales", "/cgu", "/confidentialite",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "hourly", priority: 1 },
    ...STATIC_PATHS.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: "weekly" as const, priority: 0.5 })),
  ];

  try {
    const published = { publishedAt: { not: null, lte: new Date() } };
    const [categories, articles] = await Promise.all([
      prisma.category.findMany({ where: { articles: { some: published } }, select: { slug: true } }),
      prisma.article.findMany({
        where: published,
        select: { slug: true, updatedAt: true },
        orderBy: { publishedAt: "desc" },
        take: 45000, // un sitemap est limité à 50 000 adresses
      }),
    ]);

    return [
      ...pages,
      ...categories.map((c) => ({ url: `${SITE_URL}/category/${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
      ...articles.map((a) => ({ url: `${SITE_URL}/article/${a.slug}`, lastModified: a.updatedAt, priority: 0.7 })),
    ];
  } catch (error) {
    console.error("[SITEMAP] Base inaccessible:", error);
    return pages;
  }
}
