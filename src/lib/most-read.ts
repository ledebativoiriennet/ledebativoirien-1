import { prisma } from "./prisma";

/** Articles les plus vus sur 7 jours, complétés par les plus récents s'il y a trop peu de lectures. */
export async function getMostReadArticles(count: number) {
  const now = new Date();
  const published = { publishedAt: { not: null, lte: now } };
  const select = { id: true, slug: true, title: true } as const;

  const top = await prisma.articleView.groupBy({
    by: ["articleId"],
    where: { viewedAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) }, article: published },
    _count: { articleId: true },
    orderBy: { _count: { articleId: "desc" } },
    take: count,
  });
  const ids = top.map((t) => t.articleId);
  const viewed = await prisma.article.findMany({ where: { id: { in: ids } }, select });
  viewed.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (viewed.length === count) return viewed;

  const recent = await prisma.article.findMany({
    where: { ...published, id: { notIn: ids } },
    orderBy: { publishedAt: "desc" },
    take: count - viewed.length,
    select,
  });
  return [...viewed, ...recent];
}
