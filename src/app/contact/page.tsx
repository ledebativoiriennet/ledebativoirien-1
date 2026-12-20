import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/site";

const EMAIL = "ledebativoirien@gmail.com";

export const metadata: Metadata = {
  title: "Contacter la rédaction - Le Débat Ivoirien",
  description: "Joindre la rédaction du Débat Ivoirien par e-mail ou par téléphone : information, contribution, devis entreprise.",
  alternates: { canonical: `${SITE_URL}/contact` },
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const isB2B = (await searchParams).subject === "B2B";
  const subject = isB2B ? "Demande de devis entreprise" : "Message à la rédaction";

  return (
    <div className="container" style={{ maxWidth: "720px", padding: "2rem 1rem 4rem" }}>
      <h1 style={{ fontSize: "2rem", fontWeight: 900, marginBottom: "1rem" }}>
        {isB2B ? "Demander un devis" : "Nous contacter"}
      </h1>
      <p style={{ lineHeight: 1.7, marginBottom: "2rem" }}>
        {isB2B
          ? "Écrivez-nous avec le nom de votre entreprise et le nombre de lecteurs à équiper."
          : "Une information, une correction, un projet d'article ? Écrivez à la rédaction ou appelez-nous."}
      </p>
      <a href={`mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`} className="btn btn-primary">
        Écrire à {EMAIL}
      </a>
      <h2 style={{ fontSize: "1.2rem", fontWeight: 800, margin: "2.5rem 0 0.75rem" }}>Par téléphone</h2>
      <ul style={{ listStyle: "none", padding: 0, lineHeight: 2 }}>
        <li><a href="tel:+2250759697965">+225 07 59 69 79 65</a></li>
        <li><a href="tel:+2250140007424">+225 01 40 00 74 24</a></li>
        <li><a href="tel:+2250709605958">+225 07 09 60 59 58</a></li>
      </ul>
      <p style={{ marginTop: "2rem" }}>
        Pour une campagne publicitaire, passez par l&apos;<Link href="/annonceurs" style={{ color: "var(--primary)", fontWeight: 700 }}>espace annonceurs</Link>.
      </p>
    </div>
  );
}
