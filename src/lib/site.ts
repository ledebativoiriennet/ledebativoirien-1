/** Adresse publique du site, sans barre finale. La même partout, pour que Google ne voie qu'une version de chaque page. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ledebativoirien.net").replace(/\/+$/, "");

/** Adresse où renvoyer le lecteur après un paiement. En production, jamais localhost. */
export const APP_URL = process.env.NODE_ENV === "development" && !process.env.NEXT_PUBLIC_SITE_URL ? "http://localhost:3000" : SITE_URL;

/** JSON destiné à une balise <script> : un « </script> » dans un titre ne peut pas en sortir. */
export function jsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function escapeXml(text: string): string {
  return text.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
}
