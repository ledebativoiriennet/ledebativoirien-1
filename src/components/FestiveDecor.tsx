"use client";

import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";

const BULB_COUNT = 40;
const FLAKE_COUNT = 28;

// Valeurs calculées à partir de l'index (et non aléatoires) pour que le rendu
// serveur et le rendu navigateur soient identiques.
const flakes = Array.from({ length: FLAKE_COUNT }, (_, i) => ({
  left: `${(i * 37 + 5) % 100}%`,
  size: `${4 + ((i * 5) % 6)}px`,
  duration: `${8 + ((i * 3) % 7)}s`,
  delay: `${(i * 7) % 10}s`,
  drift: `${((i * 23) % 80) - 40}px`,
}));

/** Guirlande lumineuse et chute de neige, purement décoratives. */
export default function FestiveDecor() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;

  return (
    <div className="festive-decor" aria-hidden="true">
      <div className="festive-garland">
        {Array.from({ length: BULB_COUNT }, (_, i) => (
          <span key={i} className="festive-bulb" />
        ))}
      </div>
      <div className="festive-snow">
        {flakes.map((flake, i) => (
          <span
            key={i}
            className="festive-flake"
            style={
              {
                left: flake.left,
                width: flake.size,
                height: flake.size,
                animationDuration: flake.duration,
                animationDelay: flake.delay,
                "--drift": flake.drift,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
