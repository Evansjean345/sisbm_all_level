import type { LucideIcon } from "lucide-react";
import { Bike, Bus, Car, Container, Forklift, Truck, Van } from "lucide-react";

import type { StatusTone } from "@/components/status-badge";
import { toNumber } from "@/lib/format";
import { MOVING_KPH } from "@/lib/track";
import type { VehicleDetail, VehicleType } from "@/types/vehicle";

/**
 * État fin d'un véhicule. Pas d'état « en alerte » : un véhicule au-dessus de
 * sa limite reste « en déplacement » (les excès de vitesse sont suivis dans
 * les événements et les rapports, pas sur la carte).
 */
export type FleetState = "moving" | "idle" | "stopped" | "offline" | "unknown";

/** Catégorie de la légende de la carte (regroupe les états). */
export type FleetCategory = "moving" | "parked" | "offline";

/** Au-delà, la dernière position est considérée comme obsolète. */
export const STALE_MS = 60 * 60_000;

export const VEHICLE_ICONS: Record<VehicleType, LucideIcon> = {
  car: Car,
  van: Van,
  truck: Truck,
  tanker: Container,
  bus: Bus,
  motorcycle: Bike,
  trailer: Container,
  machinery: Forklift,
  other: Car,
};

export const FLEET_STATE_META: Record<FleetState, { label: string; tone: StatusTone }> = {
  moving: { label: "En déplacement", tone: "success" },
  idle: { label: "Moteur tournant", tone: "danger" },
  stopped: { label: "À l'arrêt", tone: "danger" },
  offline: { label: "Hors ligne", tone: "neutral" },
  unknown: { label: "Sans position", tone: "neutral" },
};

export const CATEGORY_OF: Record<FleetState, FleetCategory> = {
  moving: "moving",
  idle: "parked",
  stopped: "parked",
  offline: "offline",
  unknown: "offline",
};

export const FLEET_CATEGORIES: Array<{ value: FleetCategory; label: string; dot: string }> = [
  { value: "moving", label: "En déplacement", dot: "bg-emerald-500" },
  { value: "parked", label: "À l'arrêt", dot: "bg-red-500" },
  { value: "offline", label: "Hors ligne", dot: "bg-zinc-400" },
];

/** Pastille colorée du marqueur (fond + texte) par état. */
export const FLEET_STATE_SWATCH: Record<FleetState, string> = {
  moving: "bg-emerald-500 text-white",
  idle: "bg-red-500 text-white",
  stopped: "bg-red-500 text-white",
  offline: "bg-zinc-400 text-white dark:bg-zinc-600",
  unknown: "bg-zinc-300 text-zinc-700",
};

export function positionAge(vehicle: VehicleDetail, now = Date.now()): number | null {
  const p = vehicle.lastPosition;
  return p ? now - new Date(p.recordedAt).getTime() : null;
}

export function fleetState(vehicle: VehicleDetail, now = Date.now()): FleetState {
  const p = vehicle.lastPosition;
  if (!p) return "unknown";
  const age = positionAge(vehicle, now) ?? Number.POSITIVE_INFINITY;
  if (p.connectionState === "offline" || age > STALE_MS) return "offline";
  const speed = toNumber(p.speedKph) ?? 0;
  if (speed > MOVING_KPH) return "moving";
  if (p.ignition) return "idle";
  return "stopped";
}

export function hasPosition(
  v: VehicleDetail,
): v is VehicleDetail & { lastPosition: NonNullable<VehicleDetail["lastPosition"]> } {
  return Boolean(
    v.lastPosition &&
      Number.isFinite(Number(v.lastPosition.latitude)) &&
      Number.isFinite(Number(v.lastPosition.longitude)),
  );
}
