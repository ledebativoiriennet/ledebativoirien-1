import type { Metadata } from "next";
import UnsubscribeForm from "./UnsubscribeForm";

export const metadata: Metadata = {
  title: "Se désabonner de la newsletter - Le Débat Ivoirien",
  robots: { index: false },
};

export default function UnsubscribePage() {
  return (
    <div className="container" style={{ maxWidth: "520px", padding: "2rem 1rem 4rem" }}>
      <h1 style={{ fontSize: "1.8rem", fontWeight: 900, marginBottom: "1rem" }}>Se désabonner de la newsletter</h1>
      <UnsubscribeForm />
    </div>
  );
}
