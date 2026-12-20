import { createHash, randomBytes, timingSafeEqual } from "crypto";

/** Compare deux secrets en temps constant. Faux si l'un des deux manque. */
export function secretsMatch(received: string | null | undefined, expected: string | null | undefined): boolean {
  if (!received || !expected) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(received), digest(expected));
}

let temporarySecret: string | null = null;

/**
 * Secret de signature des sessions. Sans NEXTAUTH_SECRET en production, un secret
 * aléatoire est généré : le site reste sûr et en ligne, mais les lecteurs sont
 * déconnectés à chaque redémarrage du serveur.
 */
export function getAuthSecret(): string {
  if (process.env.NEXTAUTH_SECRET) return process.env.NEXTAUTH_SECRET;
  if (process.env.NODE_ENV !== "production") return "dev-only-secret";
  if (!temporarySecret) {
    console.error("[SÉCURITÉ] NEXTAUTH_SECRET est absent : sessions temporaires. Définissez-le sur le serveur.");
    temporarySecret = randomBytes(32).toString("hex");
  }
  return temporarySecret;
}
