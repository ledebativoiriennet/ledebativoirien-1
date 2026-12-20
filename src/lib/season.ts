/**
 * Habillage des fêtes de fin d'année : actif du 1er décembre au 6 janvier inclus.
 * Les dates sont lues en UTC, qui est aussi l'heure d'Abidjan.
 * Renvoie le message de vœux à afficher, ou null hors saison.
 */
export function getFestiveGreeting(now: Date = new Date()): string | null {
  const month = now.getUTCMonth();
  const day = now.getUTCDate();

  if (month === 11 && (day === 24 || day === 25)) return "Joyeux Noël à toutes et à tous !";
  if (month === 11 && day === 31) return "Bon réveillon !";
  if (month === 11) return "Joyeuses fêtes de fin d'année !";
  if (month === 0 && day <= 6) return `Bonne année ${now.getUTCFullYear()} !`;
  return null;
}
