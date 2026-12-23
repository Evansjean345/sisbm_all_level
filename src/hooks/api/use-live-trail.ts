"use client";

import { useEffect, useMemo } from "react";

import { liveTrailLatLngs } from "@/lib/live-trail";
import { useRealtimeStore } from "@/stores/realtime/realtime-store";

/** Fréquence d'élagage : la trace s'efface au fil des secondes, même sans nouvelle position. */
const PRUNE_EVERY_MS = 1000;

/**
 * Trace dynamique (60 dernières secondes) du véhicule suivi, en mémoire seulement.
 *
 * - `vehicleId` renseigné et `enabled` : la trace démarre (vide) et se remplit à
 *   chaque position GPS reçue en temps réel ;
 * - autre véhicule, `enabled` à faux, démontage (l'utilisateur quitte la
 *   supervision) : la trace est supprimée.
 *
 * Renvoie les points [lat, lng] à dessiner (tableau vide si rien à afficher).
 */
export function useLiveTrail(vehicleId: string | null | undefined, enabled = true): [number, number][] {
  const suivi = enabled && vehicleId ? vehicleId : null;

  useEffect(() => {
    const store = useRealtimeStore.getState();
    store.watchTrail(suivi);
    if (!suivi) return;
    // Élagage régulier : à l'arrêt du véhicule, la trace disparaît progressivement.
    const timer = window.setInterval(() => useRealtimeStore.getState().pruneTrail(Date.now()), PRUNE_EVERY_MS);
    return () => {
      window.clearInterval(timer);
      useRealtimeStore.getState().watchTrail(null);
    };
  }, [suivi]);

  const trail = useRealtimeStore((s) => s.trail);
  return useMemo(() => (suivi && trail.vehicleId === suivi ? liveTrailLatLngs(trail.points) : []), [suivi, trail]);
}
