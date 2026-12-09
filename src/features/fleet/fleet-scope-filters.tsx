"use client";

import { Building2, Layers } from "lucide-react";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_FLEETS, ALL_ORGANIZATIONS, type FleetOrganization } from "@/features/fleet/fleet-sort";
import type { Group } from "@/types/group";

/**
 * Périmètre de la supervision : client (organisation) puis flotte (groupe
 * de véhicules) de ce client. Au niveau plateforme, la flotte se choisit une
 * fois le client choisi ; aux niveaux 2 et 3, seul le choix de la flotte
 * s'affiche (le compte n'a qu'une organisation).
 */
export function FleetScopeFilters({
  showOrganization,
  organizations,
  organizationFilter,
  onOrganizationChange,
  fleets,
  fleetsLoading,
  fleetFilter,
  onFleetChange,
}: {
  showOrganization: boolean;
  organizations: FleetOrganization[];
  organizationFilter: string;
  onOrganizationChange: (id: string) => void;
  fleets: Group[];
  fleetsLoading: boolean;
  fleetFilter: string;
  onFleetChange: (id: string) => void;
}) {
  const sansClient = showOrganization && organizationFilter === ALL_ORGANIZATIONS;
  const total = organizations.reduce((n, o) => n + o.count, 0);
  let fleetPlaceholder = "Toutes les flottes";
  if (sansClient) fleetPlaceholder = "Choisissez d'abord un client";
  else if (fleetsLoading) fleetPlaceholder = "Chargement des flottes…";
  else if (fleets.length === 0) fleetPlaceholder = "Aucune flotte pour ce client";
  const fleetDisabled = sansClient || fleetsLoading || fleets.length === 0;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
      {showOrganization ? (
        <div className="flex flex-col gap-1.5 sm:w-72">
          <label htmlFor="fleet-client" className="font-medium text-sm">
            Client
          </label>
          <Select value={organizationFilter} onValueChange={onOrganizationChange}>
            <SelectTrigger id="fleet-client" className="w-full bg-card">
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <Building2 className="text-muted-foreground" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent position="popper" align="end" className="max-h-80">
              <SelectGroup>
                <SelectItem value={ALL_ORGANIZATIONS}>
                  Toutes les organisations
                  <span className="ml-auto pl-3 text-muted-foreground tabular-nums">{total}</span>
                </SelectItem>
                {organizations.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    <span className="truncate">{o.name}</span>
                    <span className="ml-auto pl-3 text-muted-foreground tabular-nums">{o.count}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5 sm:w-72">
        <label htmlFor="fleet-group" className="font-medium text-sm">
          Flotte
        </label>
        <Select value={fleetDisabled ? "" : fleetFilter} onValueChange={onFleetChange} disabled={fleetDisabled}>
          <SelectTrigger id="fleet-group" className="w-full bg-card">
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {fleetDisabled ? null : <Layers className="text-muted-foreground" />}
              <SelectValue placeholder={fleetPlaceholder} />
            </span>
          </SelectTrigger>
          <SelectContent position="popper" align="end" className="max-h-80">
            <SelectGroup>
              <SelectItem value={ALL_FLEETS}>Toutes les flottes</SelectItem>
              {fleets.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full border"
                    style={{ backgroundColor: g.color ?? "transparent" }}
                  />
                  <span className="truncate">{g.name}</span>
                  <span className="ml-auto pl-3 text-muted-foreground tabular-nums">{g.membersCount}</span>
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
