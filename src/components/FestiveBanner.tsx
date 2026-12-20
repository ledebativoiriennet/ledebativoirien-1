"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "ldi_neige";

/** Bandeau de vœux, avec le choix de couper la neige (mémorisé sur l'appareil). */
export default function FestiveBanner({ greeting }: { greeting: string }) {
  const [snow, setSnow] = useState(true);

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) === "non") setSnow(false);
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-sans-neige", !snow);
  }, [snow]);

  function toggle() {
    localStorage.setItem(STORAGE_KEY, snow ? "non" : "oui");
    setSnow(!snow);
  }

  return (
    <div className="festive-banner">
      <span>{greeting}</span>
      <button type="button" className="festive-toggle" onClick={toggle}>
        {snow ? "Arrêter la neige" : "Faire neiger"}
      </button>
    </div>
  );
}
