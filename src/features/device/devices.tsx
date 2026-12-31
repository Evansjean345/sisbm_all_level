"use client";

import { useMemo, useState } from "react";

import Link from "next/link";

import { Cpu, FolderPlus, Grid2X2, List } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { PaginationBar } from "@/components/pagination-bar";
import { Can } from "@/components/providers/access-provider";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { deviceStatusMeta } from "@/components/status-labels";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DeviceCreateDialog } from "@/features/device/device-create-dialog";
import { DeviceGridView } from "@/features/device/device-grid-view";
import { DeviceListView } from "@/features/device/device-list-view";
import { type DeviceSort, DeviceToolbar } from "@/features/device/device-toolbar";
import { InUseSection } from "@/features/device/in-use-section";
import { useDevices } from "@/hooks/api/use-devices";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { fetchAllPages } from "@/lib/export/table-export";
import { deviceService } from "@/services/device.service";
import type { Device, DeviceStatus } from "@/types/device";

export type DeviceView = "grid" | "list";

const STATUS_ORDER: Record<DeviceStatus, number> = { active: 0, maintenance: 1, stock: 2, decommissioned: 3 };

function sortDevices(devices: Device[], sort: DeviceSort): Device[] {
  const copy = [...devices];
  if (sort === "created") return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "status") return copy.sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9));
  // Trackers sans IMEI (migration 055) en fin de liste.
  return copy.sort((a, b) => (a.imei ?? "\uffff").localeCompare(b.imei ?? "\uffff"));
}

export function Devices({ view }: { view: DeviceView }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DeviceStatus | "all">("all");
  const [unassigned, setUnassigned] = useState(false);
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [sort, setSort] = useState<DeviceSort>("imei");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(12);
  const [createOpen, setCreateOpen] = useState(false);

  const debounced = useDebouncedValue(search.trim());
  // L'API exige 3 caractères minimum pour `search`.
  const effectiveSearch = debounced.length >= 3 ? debounced : undefined;

  const devices = useDevices({
    page,
    perPage,
    search: effectiveSearch,
    status: status === "all" ? undefined : status,
    unassigned: unassigned || undefined,
    organizationId,
  });
  // Section « en cours d'utilisation » : trackers actifs de l'organisation filtrée.
  const active = useDevices({ status: "active", perPage: 8, organizationId });

  const rows = useMemo(() => sortDevices(devices.data?.data ?? [], sort), [devices.data, sort]);

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  // Export : TOUTES les pages avec les filtres de l'écran, dans l'ordre de tri choisi.
  const filtres = {
    search: effectiveSearch,
    status: status === "all" ? undefined : status,
    unassigned: unassigned || undefined,
    organizationId,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl leading-none tracking-tight">Liste des trackers</h1>
          <p className="text-muted-foreground text-sm">
            Tous les trackers de la plateforme : enregistrement, rattachement flespi et montage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Can levels={[1]}>
            <Button variant="outline" onClick={() => setCreateOpen(true)}>
              <FolderPlus data-icon="inline-start" />
              Nouveau tracker
            </Button>
          </Can>
          <ExportMenu<Device>
            size="default"
            title="Trackers"
            filename="trackers"
            disabled={rows.length === 0}
            filters={[
              status === "all" ? "" : `Statut : ${deviceStatusMeta[status]?.label ?? status}`,
              unassigned ? "Non montés seulement" : "",
              effectiveSearch ? `Recherche : « ${effectiveSearch} »` : "",
            ]}
            getRows={async () =>
              sortDevices(await fetchAllPages((p, n) => deviceService.list({ ...filtres, page: p, perPage: n })), sort)
            }
            columns={[
              { header: "Organisation", value: (d) => d.organization?.name ?? "", width: 22 },
              { header: "IMEI", value: (d) => d.imei ?? "", width: 18 },
              { header: "Ident flespi", value: (d) => d.flespiIdent ?? "", width: 16 },
              { header: "N° de série", value: (d) => d.serialNumber ?? "", width: 14 },
              { header: "Fabricant", value: (d) => d.manufacturer, width: 14 },
              { header: "Modèle", value: (d) => d.model, width: 14 },
              { header: "Relais", value: (d) => d.hasRelay, width: 8 },
              { header: "SIM", value: (d) => d.simMsisdn ?? "", width: 16 },
              { header: "Opérateur", value: (d) => d.simOperator ?? "", width: 12 },
              { header: "Statut", value: (d) => deviceStatusMeta[d.status]?.label ?? d.status, width: 12 },
              { header: "Dernière trame", value: (d) => d.lastSeenAt ?? null, format: "datetime", width: 18 },
              { header: "flespi device", value: (d) => d.flespiDeviceId, width: 12 },
              { header: "Canal flespi", value: (d) => d.flespiChannelId, width: 12 },
              { header: "Enregistré le", value: (d) => d.createdAt, format: "date", width: 14 },
            ]}
          />
        </div>
      </div>

      <DeviceToolbar
        search={search}
        onSearchChange={resetPage(setSearch)}
        status={status}
        onStatusChange={resetPage(setStatus)}
        unassigned={unassigned}
        onUnassignedChange={resetPage(setUnassigned)}
        sort={sort}
        onSortChange={setSort}
        organizationId={organizationId}
        onOrganizationChange={resetPage(setOrganizationId)}
        refreshing={devices.isFetching}
        onRefresh={() => {
          devices.refetch();
          active.refetch();
        }}
      />

      <InUseSection devices={active.data?.data ?? []} loading={active.isPending} />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-medium text-lg">
            Tous les trackers
            {devices.data ? (
              <span className="ml-2 font-normal text-muted-foreground text-sm">({devices.data.meta.total})</span>
            ) : null}
          </h2>
          <ToggleGroup type="single" variant="outline" size="sm" spacing={0} value={view} aria-label="Affichage">
            <ToggleGroupItem value="grid" asChild>
              <Link href="?view=grid" prefetch={false} replace scroll={false}>
                <Grid2X2 />
                Grille
              </Link>
            </ToggleGroupItem>
            <ToggleGroupItem value="list" asChild>
              <Link href="?view=list" prefetch={false} replace scroll={false}>
                <List />
                Liste
              </Link>
            </ToggleGroupItem>
          </ToggleGroup>
        </div>

        {devices.isPending ? (
          <LoadingRows rows={6} className="flex flex-col gap-2" />
        ) : devices.isError ? (
          <ErrorState error={devices.error} onRetry={() => devices.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Cpu />}
            title="Aucun tracker"
            description={
              effectiveSearch || status !== "all" || unassigned
                ? "Aucun résultat pour ces filtres."
                : "Enregistrez votre premier tracker."
            }
            action={
              <Can levels={[1]}>
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <FolderPlus data-icon="inline-start" />
                  Nouveau tracker
                </Button>
              </Can>
            }
          />
        ) : (
          <>
            {view === "list" ? <DeviceListView devices={rows} /> : <DeviceGridView devices={rows} />}
            <PaginationBar
              meta={devices.data?.meta}
              perPage={perPage}
              label="trackers"
              onPageChange={setPage}
              onPerPageChange={(n) => {
                setPerPage(n);
                setPage(1);
              }}
            />
          </>
        )}
      </div>

      <DeviceCreateDialog open={createOpen} onOpenChange={setCreateOpen} defaultOrganizationId={organizationId} />
    </div>
  );
}
