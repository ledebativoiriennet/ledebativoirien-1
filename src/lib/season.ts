/**
 * Habillage des fêtes de fin d'année : actif du 1er décembre au 6 janvier inclus.
 * Les dates sont lues en UTC, qui est aussi l'heure d'Abidjan.
 * Renvoie le message de vœux à afficher, ou null hors saison.
 */
export function getFestiveGreeting(now: Date = new Date()): string | null {
  const month = now.getUTCMonth();
  const day = now.getUTCDate();

  if (month === 11) return "Joyeuses fêtes !";
  if (month === 0 && day <= 6) return `Bonne année ${now.getUTCFullYear()} !`;
  return null;
}
