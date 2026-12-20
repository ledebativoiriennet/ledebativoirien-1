import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getArticleImage } from "@/lib/utils";
import { Metadata } from "next";
import SafeImage from "@/components/SafeImage";
import Pagination from "@/components/Pagination";
import { SITE_URL } from "@/lib/site";

export const revalidate = 60;

const PER_PAGE = 30;

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string }>
};

function parsePage(value: unknown): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 && page <= 10000 ? page : 1;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await prisma.category.findUnique({ where: { slug } });

  if (!category) return { title: 'Catégorie introuvable' };

  const baseUrl = SITE_URL;
  const page = parsePage((await searchParams).page);
  const name = category.name.replace(/&amp;/g, '&');

  return {
    title: `Actualités ${name}${page > 1 ? ` (page ${page})` : ''} - Le Débat Ivoirien`,
    description: `Retrouvez toutes les dernières actualités et articles d'investigation sur le thème : ${name}.`,
    alternates: {
      canonical: `${baseUrl}/category/${category.slug}${page > 1 ? `?page=${page}` : ''}`,
    },
    openGraph: {
      title: `Actualités ${name} | Le Débat Ivoirien`,
      description: `Toutes les informations exclusives concernant : ${name}.`,
      url: `${baseUrl}/category/${category.slug}`,
      siteName: 'Le Débat Ivoirien',
      type: 'website',
    }
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await prisma.category.findUnique({
    where: { slug }
  });

  if (!category) return notFound();

  const page = parsePage((await searchParams).page);
  const where = {
    categories: { some: { id: category.id } },
    publishedAt: { not: null, lte: new Date() }
  };
  const [articles, total] = await Promise.all([
    prisma.article.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { author: true }
    }),
    prisma.article.count({ where }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));
  if (page > pageCount) return notFound();

  return (
    <div className="container" style={{ marginTop: '2rem', marginBottom: '4rem' }}>
      <h1 className="portal-section-title" style={{ fontSize: '2rem', display: 'inline-block', marginBottom: '2rem' }}>
        {category.name.replace(/&amp;/g, '&')}
      </h1>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' }}>
        {articles.map(article => {
          const imgUrl = getArticleImage(article);
          return (
            <Link href={`/article/${article.slug}`} key={article.id}>
              <div className="article-card" style={{ height: '100%' }}>
                <div className="article-card-image" style={{ height: '180px', position: 'relative' }}>
                  {imgUrl ? (
                    <SafeImage src={imgUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ background: 'var(--foreground)', color: 'white', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 'bold' }}>LDI</div>
                  )}
                </div>
                <div className="article-card-content">
                  <div className="article-meta">
                    {new Date(article.publishedAt || new Date()).toLocaleDateString("fr-FR")}
                  </div>
                  <h2 className="article-title" style={{ fontSize: '1.1rem' }}>
                    {article.title}
                    {article.isPremium && <span className="premium-badge">PR</span>}
                    {article.isConfidentiel && <span style={{ backgroundColor: '#7f1d1d', color: 'white', padding: '0.1rem 0.3rem', borderRadius: '3px', fontSize: '0.6rem', fontWeight: 'bold', marginLeft: '0.5rem', verticalAlign: 'middle' }}>🔒 CONF.</span>}
                  </h2>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      {total === 0 && <p>Aucun article dans cette rubrique pour le moment.</p>}
      <Pagination basePath={`/category/${category.slug}`} page={page} pageCount={pageCount} />
    </div>
  );
}
