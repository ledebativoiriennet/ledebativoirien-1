/** Formules vendues sur /abonnement. Les prix font foi côté serveur. */
export const PLANS = {
  Hebdomadaire: { amount: 2000, days: 7, role: "PREMIUM" },
  Mensuel: { amount: 5000, days: 30, role: "PREMIUM" },
  Confidentiel: { amount: 5000, days: 30, role: "CONFIDENTIEL" },
  Annuel: { amount: 25000, days: 365, role: "ULTIMATE" },
} as const;

export type PlanName = keyof typeof PLANS;

export function isPlanName(value: unknown): value is PlanName {
  return typeof value === "string" && Object.hasOwn(PLANS, value);
}
