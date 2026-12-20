import { clientIp, hit } from "./rate-limit";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const PER_MINUTE = 10;
const PER_DAY = 100;
const GLOBAL_PER_DAY = 2000;

/** Limite les appels à l'IA (facturés) par visiteur et au total. Compteurs propres à chaque processus. */
export function aiRateLimit(request: Request): Response | null {
  const ip = clientIp((name) => request.headers.get(name));
  const allowed =
    hit(`m:${ip}`, PER_MINUTE, MINUTE) && hit(`d:${ip}`, PER_DAY, DAY) && hit("global", GLOBAL_PER_DAY, DAY);
  return allowed ? null : new Response("Trop de demandes. Réessayez plus tard.", { status: 429 });
}

type ChatMessage = { role: "user" | "assistant"; content: string };

/** Ne garde que du texte, les rôles attendus, et une taille raisonnable. */
export function cleanMessages(input: unknown): ChatMessage[] {
  if (!Array.isArray(input)) return [];
  return input.slice(-10).flatMap((m): ChatMessage[] => {
    if (m?.role !== "user" && m?.role !== "assistant") return [];
    const text = typeof m.content === "string"
      ? m.content
      : Array.isArray(m.parts)
        ? m.parts.filter((p: { type?: string }) => p?.type === "text").map((p: { text?: string }) => p.text ?? "").join("")
        : "";
    return text.trim() ? [{ role: m.role, content: text.slice(0, 2000) }] : [];
  });
}
