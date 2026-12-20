const DAY = 24 * 60 * 60 * 1000;
const SESSION_KEY = "ldi_promo_shown";

/**
 * Réserve l'unique invitation (newsletter, WhatsApp, notifications) de la visite.
 * Rien tant que le choix sur les cookies n'est pas fait, et jamais deux fois la même en `days` jours.
 */
export function claimPromoPopup(name: string, days: number): boolean {
  try {
    if (!localStorage.getItem("ldi_cookie_consent")) return false;
    if (sessionStorage.getItem(SESSION_KEY)) return false;
    if (Date.now() - Number(localStorage.getItem(`ldi_promo_${name}`)) < days * DAY) return false;
    localStorage.setItem(`ldi_promo_${name}`, String(Date.now()));
    sessionStorage.setItem(SESSION_KEY, name);
    return true;
  } catch {
    return false; // stockage bloqué : on s'abstient plutôt que d'insister à chaque page
  }
}
