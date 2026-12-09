"use client";

import { cn } from "cn";
import { Gauge } from "lucide-react";

import { StatusBadge } from "@/components/status-badge";
import { organizationKey, organizationName } from "@/features/fleet/fleet-sort";
import { FLEET_STATE_META, FLEET_STATE_SWATCH, fleetState, VEHICLE_ICONS } from "@/features/fleet/fleet-state";
import { formatNumber, formatRelative, toNumber } from "@/lib/format";
import type { VehicleDetail } from "@/types/vehicle";

/**
 * Liste compacte des véhicules visibles sur la carte, dans l'ordre reçu
 * (déjà trié). `groupByOrganization` : un intertitre par organisation.
 */
export function FleetVehicleList({
  vehicles,
  selectedId,
  onSelect,
  groupByOrganization = false,
  showOrganization = false,
}: {
  vehicles: VehicleDetail[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  groupByOrganization?: boolean;
  /** Nom de l'organisation sous l'immatriculation (inutile quand la liste est regroupée). */
  showOrganization?: boolean;
}) {
  if (vehicles.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground text-sm">
        Aucun véhicule pour ces filtres.
      </p>
    );
  }

  if (groupByOrganization) {
    const groupes: Array<{ id: string; name: string; vehicles: VehicleDetail[] }> = [];
    for (const v of vehicles) {
      const id = organizationKey(v);
      const dernier = groupes.at(-1);
      if (dernier?.id === id) dernier.vehicles.push(v);
      else groupes.push({ id, name: organizationName(v), vehicles: [v] });
    }
    return (
      <div className="flex flex-col gap-4">
        {groupes.map((g) => (
          <section key={g.id} className="flex flex-col gap-2">
            <h3 className="sticky top-0 z-10 flex items-center justify-between bg-card py-1 font-semibold text-muted-foreground text-xs uppercase tracking-wide">
              <span className="truncate">{g.name}</span>
              <span className="tabular-nums">{g.vehicles.length}</span>
            </h3>
            <VehicleItems vehicles={g.vehicles} selectedId={selectedId} onSelect={onSelect} showOrganization={false} />
          </section>
        ))}
      </div>
    );
  }

  return (
    <VehicleItems vehicles={vehicles} selectedId={selectedId} onSelect={onSelect} showOrganization={showOrganization} />
  );
}

function VehicleItems({
  vehicles,
  selectedId,
  onSelect,
  showOrganization,
}: {
  vehicles: VehicleDetail[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  showOrganization: boolean;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {vehicles.map((v) => {
        const state = fleetState(v);
        const meta = FLEET_STATE_META[state];
        const Icon = VEHICLE_ICONS[v.vehicleType] ?? VEHICLE_ICONS.other;
        const p = v.lastPosition;
        return (
          <li key={v.id}>
            <button
              type="button"
              aria-pressed={v.id === selectedId}
              onClick={() => onSelect(v.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                "hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                v.id === selectedId && "border-primary bg-muted/50",
              )}
            >
              <span
                className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", FLEET_STATE_SWATCH[state])}
              >
                <Icon className="size-4" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium text-sm">
                  {v.registration}
                  {showOrganization ? (
                    <span className="ml-1.5 font-normal text-muted-foreground text-xs">{organizationName(v)}</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-1 truncate text-muted-foreground text-xs">
                  <Gauge className="size-3" />
                  {p
                    ? `${formatNumber(toNumber(p.speedKph), 0)} km/h · ${formatRelative(p.recordedAt)}`
                    : "aucune position"}
                </span>
              </span>
              <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
