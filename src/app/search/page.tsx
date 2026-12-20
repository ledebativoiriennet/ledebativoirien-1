import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Metadata } from "next";
import { headers } from "next/headers";
import crypto from "crypto";
import SearchResultList from "@/components/SearchResultList";
import AISearchResult from "@/components/AISearchResult";
import { getArticleImage } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Recherche - Le Débat Ivoirien",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 200);

  if (!query) {
    return (
      <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 900, marginBottom: '1rem' }}>Recherche</h1>
        <form action="/search" method="GET" role="search" style={{ display: 'flex', gap: '0.5rem', maxWidth: '520px', margin: '0 auto' }}>
          <input name="q" type="search" required autoFocus className="input" aria-label="Mots à rechercher" placeholder="Un nom, un lieu, un sujet…" />
          <button type="submit" className="btn btn-primary">Rechercher</button>
        </form>
      </div>
    );
  }

  // Enregistrer l'événement de recherche
  let searchEventId = "";
  try {
    const headersList = await headers();
    const ip = headersList.get("x-vercel-ip") || headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";
    const todayStr = new Date().toISOString().split("T")[0];
    const ipHash = crypto.createHash("sha256").update(`${ip}-${query}-${todayStr}`).digest("hex");

    let searchEvent = await prisma.searchEvent.findFirst({
      where: { ipHash }
    });

    if (!searchEvent) {
      searchEvent = await prisma.searchEvent.create({
        data: {
          query,
          ipHash,
        }
      });
    }
    searchEventId = searchEvent.id;
  } catch (error) {
    console.error("Failed to log search event:", error);
  }

  const articles = await prisma.article.findMany({
    where: {
      publishedAt: { not: null, lte: new Date() },
      OR: [
        { title: { contains: query } },
        { content: { contains: query } },
        { excerpt: { contains: query } },
      ],
    },
    orderBy: { publishedAt: 'desc' },
    take: 40,
    include: { categories: true },
  });

  // Ces données partent telles quelles dans le navigateur : sans le texte des articles
  const results = articles.map(({ content, ...article }) => ({
    ...article,
    imageUrl: getArticleImage({ imageUrl: article.imageUrl, content }),
  }));

  return (
    <div className="container" style={{ padding: '2rem 1rem', minHeight: '70vh' }}>
      <h1 style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: '2rem', borderBottom: '4px solid var(--primary)', paddingBottom: '0.5rem', display: 'inline-block' }}>
        Résultats pour : "{query}"
      </h1>
      
      <AISearchResult query={query} />

      <p style={{ marginBottom: '2rem', color: 'var(--muted)' }}>
        {articles.length} {articles.length > 1 ? 'articles trouvés' : 'article trouvé'}
      </p>

      {articles.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem 1rem', backgroundColor: 'var(--card-bg)', borderRadius: '8px', border: '1px solid var(--border)' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Aucun résultat trouvé</h2>
          <p style={{ color: 'var(--muted)', marginTop: '0.5rem' }}>Désolé, nous n'avons trouvé aucun article correspondant à votre recherche.</p>
          <Link href="/" style={{ display: 'inline-block', marginTop: '1.5rem', color: 'var(--primary)', fontWeight: 'bold' }}>
            Retour à l'accueil
          </Link>
        </div>
      ) : (
        <SearchResultList articles={results} searchEventId={searchEventId} />
      )}
    </div>
  );
}
