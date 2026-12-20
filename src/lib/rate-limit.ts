type Counter = { count: number; resetAt: number };
const counters = new Map<string, Counter>();

/** Compteurs en mémoire, propres à chaque processus. */
function current(key: string): Counter | undefined {
  const counter = counters.get(key);
  return counter && counter.resetAt > Date.now() ? counter : undefined;
}

/** Compte un essai. Faux quand la limite est dépassée. */
export function hit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (counters.size > 10000) {
    for (const [k, c] of counters) if (c.resetAt <= now) counters.delete(k);
  }
  const counter = current(key);
  if (!counter) {
    counters.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  counter.count++;
  return counter.count <= limit;
}

/** Vrai si la limite est déjà atteinte, sans compter d'essai. */
export function isLimited(key: string, limit: number): boolean {
  return (current(key)?.count ?? 0) >= limit;
}

export function resetLimit(key: string): void {
  counters.delete(key);
}

export function clientIp(get: (name: string) => string | null | undefined): string {
  return get("x-real-ip") || get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
