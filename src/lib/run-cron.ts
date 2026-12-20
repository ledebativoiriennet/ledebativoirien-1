import { NextRequest } from "next/server";

type Handler = (request: NextRequest) => Promise<Response>;

const JOBS: Record<string, () => Promise<{ GET: Handler }>> = {
  "/api/cron/monthly-digest": () => import("@/app/api/cron/monthly-digest/route"),
  "/api/cron/newsletter": () => import("@/app/api/cron/newsletter/route"),
  "/api/cron/sports-sync": () => import("@/app/api/cron/sports-sync/route"),
  "/api/cron/sync-international-rss": () => import("@/app/api/cron/sync-international-rss/route"),
  "/api/cron/sync-search-console": () => import("@/app/api/cron/sync-search-console/route"),
  "/api/cron/update-markets": () => import("@/app/api/cron/update-markets/route"),
  "/api/cron/weather": () => import("@/app/api/cron/weather/route"),
  "/api/cron/weekly-digest": () => import("@/app/api/cron/weekly-digest/route"),
};

/**
 * Exécute une tâche planifiée dans le processus en cours, sans passer par le réseau :
 * chez l'hébergeur, le serveur ne peut pas toujours s'appeler lui-même.
 * Renvoie null si la tâche n'existe pas. L'appelant vérifie les droits.
 */
export async function runCronJob(endpoint: string, secret: string): Promise<Response | null> {
  if (!Object.hasOwn(JOBS, endpoint)) return null;
  const { GET } = await JOBS[endpoint]();
  return GET(new NextRequest(`http://interne${endpoint}`, { headers: { authorization: `Bearer ${secret}` } }));
}
