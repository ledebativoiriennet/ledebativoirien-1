import { secretsMatch } from "./secrets";

/**
 * Autorise un appel de tâche planifiée : en-tête "Authorization: Bearer <CRON_SECRET>"
 * (envoyé automatiquement par Vercel) ou paramètre ?secret= pour les planificateurs
 * externes. Refuse toujours si CRON_SECRET n'est pas défini, sauf en développement.
 */
export function isCronAuthorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return process.env.NODE_ENV === "development";

  const bearer = request.headers.get("authorization")?.replace(/^Bearer /, "");
  return secretsMatch(bearer, expected) || secretsMatch(new URL(request.url).searchParams.get("secret"), expected);
}
