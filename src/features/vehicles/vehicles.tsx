"use client";

import { useState } from "react";

import Link from "next/link";

import { Plus, RefreshCw, Search, ShieldCheck, Truck } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { PageHeader } from "@/components/page-header";
import { PaginationBar } from "@/components/pagination-bar";
import { Can } from "@/components/providers/access-provider";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { vehicleStatusMeta, vehicleTypeLabels } from "@/components/status-labels";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrganizationCell, OrganizationFilter } from "@/features/common/organization/organization-select";
import { VehicleFormDialog } from "@/features/vehicles/vehicle-form-dialog";
import { VehicleRowActions } from "@/features/vehicles/vehicle-row-actions";
import { useOrganizationLabel } from "@/hooks/api/use-organizations";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { fetchAllPages } from "@/lib/export/table-export";
import { formatDate, formatNumber, toNumber } from "@/lib/format";
import { vehicleService } from "@/services/vehicle.service";
import { VEHICLE_STATUSES, type Vehicle, type VehicleStatus } from "@/types/vehicle";

const ALL = "all";

export function Vehicles() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<VehicleStatus | typeof ALL>(ALL);
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());

  const vehicles = useVehicles({
    page,
    perPage,
    search: debouncedSearch || undefined,
    status: status === ALL ? undefined : status,
    organizationId,
  });

  const rows = vehicles.data?.data ?? [];

  const organization = useOrganizationLabel(organizationId);
  // Export : TOUTES les pages avec les filtres de l'écran (recherche, organisation, statut).
  const filtres = {
    search: debouncedSearch || undefined,
    status: status === ALL ? undefined : status,
    organizationId,
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Véhicules"
        description="Tous les véhicules de la plateforme : flotte, limites de vitesse et immobilisation à distance."
        actions={
          <>
            <ExportMenu<Vehicle>
              size="default"
              title="Véhicules"
              filename="vehicules"
              disabled={rows.length === 0}
              filters={[
                organization ? `Organisation : ${organization.name}` : "",
                status === ALL ? "" : `Statut : ${vehicleStatusMeta[status].label}`,
                debouncedSearch ? `Recherche : « ${debouncedSearch} »` : "",
              ]}
              getRows={() => fetchAllPages((p, n) => vehicleService.list({ ...filtres, page: p, perPage: n }))}
              columns={[
                { header: "Organisation", value: (v) => v.organization?.name ?? "", width: 24 },
                { header: "Immatriculation", value: (v) => v.registration, width: 16 },
                { header: "Libellé", value: (v) => v.label ?? "", width: 20 },
                { header: "Marque", value: (v) => v.brand ?? "", width: 14 },
                { header: "Modèle", value: (v) => v.model ?? "", width: 14 },
                { header: "Année", value: (v) => v.year, width: 8 },
                { header: "Type", value: (v) => vehicleTypeLabels[v.vehicleType] ?? v.vehicleType, width: 14 },
                { header: "Statut", value: (v) => vehicleStatusMeta[v.status]?.label ?? v.status, width: 12 },
                { header: "Limite (km/h)", value: (v) => toNumber(v.speedLimitKph), width: 12 },
                { header: "Kilométrage (km)", value: (v) => toNumber(v.odometerKm), width: 16 },
                { header: "Immobilisation", value: (v) => v.immobilizationEnabled, width: 14 },
                { header: "Créé le", value: (v) => v.createdAt, format: "date", width: 12 },
              ]}
            />
            <Can permission="vehicle:write">
              <Button onClick={() => setCreateOpen(true)}>
                <Plus data-icon="inline-start" />
                Nouveau véhicule
              </Button>
            </Can>
          </>
        }
      />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <InputGroup className="md:max-w-lg">
          <InputGroupInput
            placeholder="Rechercher par immatriculation…"
            aria-label="Rechercher un véhicule"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>
        <div className="flex flex-1 flex-wrap items-center gap-2 xl:justify-end">
          <OrganizationFilter
            value={organizationId}
            onChange={(id) => {
              setOrganizationId(id);
              setPage(1);
            }}
          />
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as VehicleStatus | typeof ALL);
              setPage(1);
            }}
          >
            <SelectTrigger size="sm">
              <span className="text-muted-foreground">Statut :</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectGroup>
                <SelectItem value={ALL}>Tous</SelectItem>
                {VEHICLE_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {vehicleStatusMeta[s].label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => vehicles.refetch()} disabled={vehicles.isFetching}>
            <RefreshCw data-icon="inline-start" className={vehicles.isFetching ? "animate-spin" : undefined} />
            Actualiser
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="px-0">
          {vehicles.isPending ? (
            <LoadingRows rows={6} />
          ) : vehicles.isError ? (
            <div className="px-4">
              <ErrorState error={vehicles.error} onRetry={() => vehicles.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<Truck />}
                title="Aucun véhicule"
                description={
                  debouncedSearch ? "Aucun résultat pour cette recherche." : "Ajoutez votre premier véhicule."
                }
                action={
                  <Can permission="vehicle:write">
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus data-icon="inline-start" />
                      Nouveau véhicule
                    </Button>
                  </Can>
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Immatriculation</TableHead>
                      <TableHead className="hidden md:table-cell">Organisation</TableHead>
                      <TableHead className="hidden md:table-cell">Marque / modèle</TableHead>
                      <TableHead className="hidden lg:table-cell">Type</TableHead>
                      <TableHead>Limite</TableHead>
                      <TableHead className="hidden lg:table-cell">Kilométrage</TableHead>
                      <TableHead className="hidden sm:table-cell">Immobilisation</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="hidden xl:table-cell">Créé le</TableHead>
                      <TableHead className="w-12">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((v) => {
                      const meta = vehicleStatusMeta[v.status] ?? {
                        label: v.status,
                        tone: "neutral" as const,
                      };
                      return (
                        <TableRow key={v.id}>
                          <TableCell>
                            <Link
                              href={`/dashboard/vehicles/${v.id}`}
                              prefetch={false}
                              className="flex flex-col hover:underline"
                            >
                              <span className="font-medium">{v.registration}</span>
                              {v.label ? <span className="text-muted-foreground text-xs">{v.label}</span> : null}
                            </Link>
                          </TableCell>
                          <TableCell className="hidden max-w-48 md:table-cell">
                            <OrganizationCell organization={v.organization} />
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="flex flex-col">
                              <span>{[v.brand, v.model].filter(Boolean).join(" ") || "—"}</span>
                              <span className="text-muted-foreground text-xs">{v.year ?? ""}</span>
                            </div>
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground lg:table-cell">
                            {vehicleTypeLabels[v.vehicleType] ?? v.vehicleType}
                          </TableCell>
                          <TableCell className="tabular-nums">{formatNumber(v.speedLimitKph)} km/h</TableCell>
                          <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">
                            {formatNumber(v.odometerKm)} km
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            {v.immobilizationEnabled ? (
                              <StatusBadge tone="success" dot={false}>
                                <ShieldCheck className="size-3" />
                                Autorisée
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="neutral" dot={false}>
                                Désactivée
                              </StatusBadge>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground xl:table-cell">
                            {formatDate(v.createdAt)}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end">
                              <VehicleRowActions vehicle={v} />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <PaginationBar
                meta={vehicles.data?.meta}
                perPage={perPage}
                label="véhicules"
                onPageChange={setPage}
                onPerPageChange={(n) => {
                  setPerPage(n);
                  setPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      <VehicleFormDialog open={createOpen} onOpenChange={setCreateOpen} defaultOrganizationId={organizationId} />
    </div>
  );
}
