import { type FleetState, fleetState } from "@/features/fleet/fleet-state";
import { toNumber } from "@/lib/format";
import type { VehicleDetail } from "@/types/vehicle";

/**
 * Tri et regroupement des véhicules de la supervision par organisation
 * (calculés côté client sur la flotte déjà chargée).
 */

export const ALL_ORGANIZATIONS = "all";
export const ALL_FLEETS = "all";
export const NO_ORGANIZATION = "none";

export const FLEET_SORTS = [
  { value: "organization", label: "Organisation" },
  { value: "registration", label: "Immatriculation" },
  { value: "recent", label: "Dernière position" },
  { value: "speed", label: "Vitesse" },
  { value: "state", label: "État" },
] as const;
export type FleetSort = (typeof FLEET_SORTS)[number]["value"];

export interface FleetOrganization {
  id: string;
  name: string;
  count: number;
}

/** Identifiant de regroupement d'un véhicule (`none` sans organisation). */
export function organizationKey(v: VehicleDetail): string {
  return v.organization?.id ?? v.organizationId;
}

export function organizationName(v: VehicleDetail): string {
  return v.organization?.name ?? "Sans organisation";
}

/** Organisations présentes dans la flotte, par nom, avec leur nombre de véhicules. */
export function fleetOrganizations(vehicles: readonly VehicleDetail[]): FleetOrganization[] {
  const map = new Map<string, FleetOrganization>();
  for (const v of vehicles) {
    const id = organizationKey(v);
    const o = map.get(id);
    if (o) o.count++;
    else map.set(id, { id, name: organizationName(v), count: 1 });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

// Les alertes d'abord, puis les véhicules en activité, enfin ceux hors ligne.
const STATE_RANK: Record<FleetState, number> = { alert: 0, moving: 1, idle: 2, stopped: 3, offline: 4, unknown: 5 };

const byRegistration = (a: VehicleDetail, b: VehicleDetail) =>
  a.registration.localeCompare(b.registration, "fr", { numeric: true });
const recordedAt = (v: VehicleDetail) => (v.lastPosition ? new Date(v.lastPosition.recordedAt).getTime() : -1);
const speed = (v: VehicleDetail) => (v.lastPosition ? (toNumber(v.lastPosition.speedKph) ?? 0) : -1);

export function sortVehicles(vehicles: readonly VehicleDetail[], sort: FleetSort, now = Date.now()): VehicleDetail[] {
  const list = [...vehicles];
  switch (sort) {
    case "organization":
      return list.sort((a, b) => organizationName(a).localeCompare(organizationName(b), "fr") || byRegistration(a, b));
    case "registration":
      return list.sort(byRegistration);
    case "recent":
      return list.sort((a, b) => recordedAt(b) - recordedAt(a) || byRegistration(a, b));
    case "speed":
      return list.sort((a, b) => speed(b) - speed(a) || byRegistration(a, b));
    case "state":
      return list.sort(
        (a, b) => STATE_RANK[fleetState(a, now)] - STATE_RANK[fleetState(b, now)] || byRegistration(a, b),
      );
    default:
      return list;
  }
}
