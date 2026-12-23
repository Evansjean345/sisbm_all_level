import { create } from "zustand";

import { appendLiveTrail, type LiveTrailPoint, pruneLiveTrail } from "@/lib/live-trail";
import type { DeviceStatusEvent, PositionEvent } from "@/lib/realtime/transmit";

/**
 * État temps réel reçu par SSE, partagé par tous les écrans.
 *
 * Volontairement HORS du cache React Query : les listes (`/fleet/live`,
 * `/admin/vehicles`, détails) gardent leur forme et leur rafraîchissement ;
 * les écrans superposent ces dernières valeurs au moment du rendu
 * (cf. `useLiveVehicles`). Une trame différée (Store & Forward) plus ancienne
 * que la valeur connue n'écrase jamais une position plus récente.
 *
 * Trace dynamique (`trail`) : positions des 60 dernières secondes du SEUL
 * véhicule suivi, en mémoire uniquement (ni API, ni historique, ni stockage
 * du navigateur). Vidée dès que le suivi s'arrête.
 */
export type RealtimeStatus = "idle" | "connecting" | "connected" | "reconnecting" | "disconnected";

export interface LivePosition extends PositionEvent {
  /** Réception navigateur (ms). */
  receivedAt: number;
}

export interface LiveDeviceStatus extends DeviceStatusEvent {
  receivedAt: number;
}

interface RealtimeState {
  status: RealtimeStatus;
  /** Canaux dont l'abonnement a été accepté par l'API. */
  channels: number;
  /** Par véhicule. */
  positions: Record<string, LivePosition>;
  /** Par boîtier. */
  devices: Record<string, LiveDeviceStatus>;
  lastEventAt: number | null;
  /** Nombre d'évènements reçus depuis l'ouverture (indicateur de l'en-tête). */
  received: number;
  /** Trace dynamique du véhicule suivi (60 dernières secondes). */
  trail: { vehicleId: string | null; points: readonly LiveTrailPoint[] };

  setStatus: (status: RealtimeStatus) => void;
  setChannels: (channels: number) => void;
  /** Applique un lot d'évènements en UNE mise à jour (un rendu par seconde au plus). */
  applyBatch: (positions: PositionEvent[], devices: DeviceStatusEvent[]) => void;
  /** Démarre (véhicule) ou arrête (`null`) la trace dynamique : la trace précédente est supprimée. */
  watchTrail: (vehicleId: string | null) => void;
  /** Retire les points de plus de 60 secondes (le véhicule ne bouge plus). */
  pruneTrail: (now: number) => void;
  reset: () => void;
}

const newer = (a: string, b: string | undefined) => !b || Date.parse(a) >= Date.parse(b);

const NO_TRAIL: RealtimeState["trail"] = { vehicleId: null, points: [] };

export const useRealtimeStore = create<RealtimeState>()((set) => ({
  status: "idle",
  channels: 0,
  positions: {},
  devices: {},
  lastEventAt: null,
  received: 0,
  trail: NO_TRAIL,

  setStatus: (status) => set({ status }),
  setChannels: (channels) => set({ channels }),

  applyBatch: (positionEvents, deviceEvents) =>
    set((state) => {
      if (positionEvents.length === 0 && deviceEvents.length === 0) return state;
      const now = Date.now();
      const positions = { ...state.positions };
      for (const p of positionEvents) {
        if (!p.vehicleId) continue; // boîtier en stock : rien à placer sur la carte
        if (newer(p.recordedAt, positions[p.vehicleId]?.recordedAt)) {
          positions[p.vehicleId] = { ...p, receivedAt: now };
        }
      }
      const devices = { ...state.devices };
      for (const d of deviceEvents) {
        if (newer(d.lastSeenAt, devices[d.deviceId]?.lastSeenAt)) {
          devices[d.deviceId] = { ...d, receivedAt: now };
        }
      }
      // Trace dynamique : TOUTES les positions du lot pour le véhicule suivi
      // (`positions` ne garde que la dernière).
      let trail = state.trail;
      if (trail.vehicleId) {
        const suivi = positionEvents.filter((p) => p.vehicleId === trail.vehicleId);
        const points = appendLiveTrail(trail.points, suivi, now);
        if (points !== trail.points) trail = { vehicleId: trail.vehicleId, points };
      }
      return {
        positions,
        devices,
        lastEventAt: now,
        received: state.received + positionEvents.length + deviceEvents.length,
        trail,
      };
    }),

  watchTrail: (vehicleId) =>
    set((state) =>
      // Même véhicule (rendu en double du mode strict) : la trace en cours est gardée.
      state.trail.vehicleId === vehicleId ? state : { trail: vehicleId ? { vehicleId, points: [] } : NO_TRAIL },
    ),

  pruneTrail: (now) =>
    set((state) => {
      const points = pruneLiveTrail(state.trail.points, now);
      return points === state.trail.points ? state : { trail: { vehicleId: state.trail.vehicleId, points } };
    }),

  reset: () =>
    set({
      status: "idle",
      channels: 0,
      positions: {},
      devices: {},
      lastEventAt: null,
      received: 0,
      trail: NO_TRAIL,
    }),
}));
