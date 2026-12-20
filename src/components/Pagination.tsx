import Link from "next/link";

interface Props {
  basePath: string;
  page: number;
  pageCount: number;
}

export default function Pagination({ basePath, page, pageCount }: Props) {
  if (pageCount <= 1) return null;
  const href = (target: number) => (target === 1 ? basePath : `${basePath}?page=${target}`);

  return (
    <nav className="pagination" aria-label="Pages de la rubrique">
      {page > 1 ? <Link href={href(page - 1)} rel="prev" className="btn btn-secondary">← Plus récents</Link> : <span />}
      <span>Page {page} sur {pageCount}</span>
      {page < pageCount ? <Link href={href(page + 1)} rel="next" className="btn btn-secondary">Plus anciens →</Link> : <span />}
    </nav>
  );
}
