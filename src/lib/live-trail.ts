/**
 * =========================================================================
 *  TRACE DYNAMIQUE — suivi en temps réel d'un véhicule
 * =========================================================================
 *
 * Trace verte des 30 DERNIÈRES SECONDES de déplacement du véhicule suivi,
 * construite à partir des positions GPS reçues en temps réel (SSE).
 *
 *   - Actualisation : à chaque nouvelle position GPS reçue.
 *   - Suppression   : automatique, les points de plus de 30 s disparaissent
 *                     (à l'arrêt, la trace s'efface progressivement).
 *   - Persistance   : AUCUNE — mémoire du navigateur seulement : rien n'est
 *                     envoyé à l'API, ni enregistré dans l'historique des
 *                     déplacements ou les rapports.
 *   - Perte du GPS  : aucune position n'est inventée (pas d'interpolation).
 *   - Fin du suivi  : la trace est supprimée quand l'utilisateur quitte la
 *                     supervision du véhicule (autre véhicule, fermeture du
 *                     panneau, changement de page).
 */

/** Paramètres fonctionnels de la trace dynamique. */
export const LIVE_TRAIL = {
  /** Durée maximale : 30 secondes. */
  durationMs: 30 * 1000,
  /** Vert #00C853. */
  color: "#00C853",
  /** Épaisseur : 5 px. */
  weight: 5,
  opacity: 0.9,
  /**
   * Une trame plus ancienne que ce délai (trames en différé, Store & Forward)
   * n'est pas du temps réel : elle n'entre pas dans la trace.
   */
  maxLagMs: 2 * 60 * 1000,
} as const;

export interface LiveTrailPoint {
  lat: number;
  lng: number;
  /** Horodatage GPS (ms) : ordre des points. */
  recordedAt: number;
  /** Instant d'affichage (ms, horloge du navigateur) : sert à l'expiration. */
  timestamp: number;
}

/** Position reçue en temps réel (sous-ensemble de `PositionEvent`). */
export interface LiveTrailPosition {
  latitude: number;
  longitude: number;
  recordedAt: string;
}

/** Coordonnées exploitables (pas de 0,0 « sans fix », pas de valeur hors bornes). */
function validCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/** Retire les points de plus de 30 secondes. Même tableau si rien n'expire. */
export function pruneLiveTrail(trail: readonly LiveTrailPoint[], now: number): readonly LiveTrailPoint[] {
  const cutoff = now - LIVE_TRAIL.durationMs;
  let first = 0;
  while (first < trail.length && trail[first].timestamp < cutoff) first++;
  return first === 0 ? trail : trail.slice(first);
}

/**
 * Ajoute les nouvelles positions GPS (dans l'ordre GPS) puis ne garde que les
 * 30 dernières secondes. Une position déjà connue, plus ancienne que le
 * dernier point ou en différé est ignorée : la trace ne recule jamais.
 *
 * Plusieurs positions arrivent groupées (un rendu par seconde au plus) : leur
 * écart GPS est conservé pour l'expiration, la plus récente valant `now`.
 */
export function appendLiveTrail(
  trail: readonly LiveTrailPoint[],
  positions: readonly LiveTrailPosition[],
  now: number,
): readonly LiveTrailPoint[] {
  const recues = positions
    .map((p) => ({ lat: Number(p.latitude), lng: Number(p.longitude), recordedAt: Date.parse(p.recordedAt) }))
    .filter((p) => Number.isFinite(p.recordedAt) && validCoordinates(p.lat, p.lng))
    .filter((p) => now - p.recordedAt <= LIVE_TRAIL.maxLagMs)
    .sort((a, b) => a.recordedAt - b.recordedAt);
  if (recues.length === 0) return pruneLiveTrail(trail, now);

  const plusRecente = recues[recues.length - 1].recordedAt;
  let dernier = trail.length > 0 ? trail[trail.length - 1].recordedAt : Number.NEGATIVE_INFINITY;
  const ajouts: LiveTrailPoint[] = [];
  for (const p of recues) {
    if (p.recordedAt <= dernier) continue;
    dernier = p.recordedAt;
    ajouts.push({ ...p, timestamp: now - (plusRecente - p.recordedAt) });
  }
  return pruneLiveTrail(ajouts.length > 0 ? [...trail, ...ajouts] : trail, now);
}

/** Points [lat, lng] pour la polyligne Leaflet. */
export function liveTrailLatLngs(trail: readonly LiveTrailPoint[]): [number, number][] {
  return trail.map((p) => [p.lat, p.lng]);
}
