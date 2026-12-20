"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container" style={{ textAlign: "center", padding: "4rem 1rem" }}>
      <h1 style={{ fontSize: "1.8rem", fontWeight: 900, marginBottom: "1rem" }}>Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p style={{ marginBottom: "2rem" }}>Vérifiez votre connexion, puis réessayez.</p>
      <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-primary" onClick={() => retry()}>Réessayer</button>
        <Link href="/" className="btn btn-secondary">Retour à l&apos;accueil</Link>
      </div>
    </div>
  );
}
