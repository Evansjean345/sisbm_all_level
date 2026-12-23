"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Contact, Plus, RefreshCw, Search, Truck, UsersRound, UserX } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PaginationBar } from "@/components/pagination-bar";
import { Can, useOptionalAccess } from "@/components/providers/access-provider";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrganizationCell } from "@/features/common/organization/organization-select";
import { DriverAvatar } from "@/features/driver/driver-avatar";
import { DriverFormDialog } from "@/features/driver/driver-form-dialog";
import { DriverRowActions } from "@/features/driver/driver-row-actions";
import { ALL_ORGANIZATIONS, DriverOrganizationFilter, NO_ORGANIZATION } from "@/features/driver/driver-selects";
import { licenseState } from "@/features/driver/license-state";
import { DriverWorkspace } from "@/features/driver/workspace/driver-workspace";
import { useDrivers } from "@/hooks/api/use-drivers";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { fetchAllPages } from "@/lib/export/table-export";
import { formatDate } from "@/lib/format";
import { driverService } from "@/services/driver.service";
import { DRIVER_STATUSES, type Driver, type DriverStatus, driverStatusMeta } from "@/types/driver";

const ALL = "all";

/**
 * Conducteurs de toutes les organisations, et vivier de l'exploitant
 * (conducteurs sans organisation).
 *
 * `organizationId` (espace client) fixe l'organisation : filtre, colonne,
 * vivier et choix d'organisation du formulaire disparaissent. Hors espace
 * client, la liste est le premier onglet de la gestion des conducteurs.
 */
export function Drivers({ organizationId: scoped }: { organizationId?: string } = {}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [organization, setOrganization] = useState(ALL_ORGANIZATIONS);
  const [status, setStatus] = useState<DriverStatus | typeof ALL>(ALL);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());

  const organizationId =
    scoped ?? (organization === ALL_ORGANIZATIONS || organization === NO_ORGANIZATION ? undefined : organization);
  const drivers = useDrivers({
    page,
    perPage,
    search: debouncedSearch || undefined,
    status: status === ALL ? undefined : status,
    organizationId,
    withoutOrganization: !scoped && organization === NO_ORGANIZATION ? true : undefined,
  });
  // Le vivier (conducteurs sans organisation) n'existe qu'au niveau plateforme.
  const isPlatform = (useOptionalAccess()?.isPlatform ?? false) && !scoped;
  const vivier = useDrivers({ page: 1, perPage: 1, withoutOrganization: true }, { enabled: isPlatform });

  const rows = drivers.data?.data ?? [];
  const total = drivers.data?.meta.total ?? 0;

  // Export : TOUTES les pages avec les filtres de l'écran.
  const filtres = {
    search: debouncedSearch || undefined,
    status: status === ALL ? undefined : status,
    organizationId,
    withoutOrganization: !scoped && organization === NO_ORGANIZATION ? true : undefined,
  };

  const headerActions = (
    <>
      <ExportMenu<Driver>
        size="default"
        title="Conducteurs"
        filename="conducteurs"
        disabled={rows.length === 0}
        filters={[
          !scoped && organization === NO_ORGANIZATION ? "Vivier (sans organisation)" : "",
          status === ALL ? "" : `Statut : ${driverStatusMeta[status].label}`,
          debouncedSearch ? `Recherche : « ${debouncedSearch} »` : "",
        ]}
        getRows={() => fetchAllPages((p, n) => driverService.list({ ...filtres, page: p, perPage: n }))}
        columns={[
          { header: "Nom", value: (d) => d.fullName, width: 24 },
          {
            header: "Organisation",
            value: (d) => d.organization?.name ?? (d.organizationId ? "" : "Vivier"),
            width: 22,
          },
          { header: "Matricule", value: (d) => d.employeeCode ?? "", width: 12 },
          { header: "Téléphone", value: (d) => d.phone ?? "", width: 16 },
          { header: "E-mail", value: (d) => d.email ?? "", width: 26 },
          { header: "N° de permis", value: (d) => d.licenseNumber ?? "", width: 16 },
          { header: "Catégories", value: (d) => d.licenseCategories.join(" "), width: 12 },
          { header: "Permis valable jusqu'au", value: (d) => d.licenseExpiresOn, format: "date", width: 14 },
          { header: "Véhicule", value: (d) => d.vehicle?.registration ?? "", width: 14 },
          { header: "Statut", value: (d) => driverStatusMeta[d.status]?.label ?? d.status, width: 12 },
        ]}
      />
      <Can permission="vehicle:write">
        <Button onClick={() => setCreateOpen(true)}>
          <Plus data-icon="inline-start" />
          Nouveau conducteur
        </Button>
      </Can>
    </>
  );

  const content = (
    <div className="flex flex-col gap-4">
      {scoped ? <div className="flex flex-wrap justify-end gap-2">{headerActions}</div> : null}

      <div className={metricGridClass}>
        <MetricCard icon={Contact} label="Conducteurs" value={total} hint="Selon les filtres en cours." />
        <MetricCard
          icon={UsersRound}
          label="Actifs (page)"
          value={rows.filter((d) => d.status === "active").length}
          hint="Statut actif."
        />
        <MetricCard
          icon={Truck}
          label="Sans véhicule (page)"
          value={rows.filter((d) => !d.vehicleId).length}
          hint="Disponibles pour un rattachement."
        />
        {isPlatform ? (
          <MetricCard
            icon={UserX}
            label="Vivier"
            value={vivier.data?.meta.total ?? "—"}
            hint="Conducteurs sans organisation."
          />
        ) : null}
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <InputGroup className="md:max-w-lg">
          <InputGroupInput
            placeholder="Nom, matricule ou n° de permis…"
            aria-label="Rechercher un conducteur"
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
          {scoped ? null : (
            <DriverOrganizationFilter
              value={organization}
              onChange={(v) => {
                setOrganization(v);
                setPage(1);
              }}
            />
          )}
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v as DriverStatus | typeof ALL);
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
                {DRIVER_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {driverStatusMeta[s].label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => drivers.refetch()} disabled={drivers.isFetching}>
            <RefreshCw data-icon="inline-start" className={drivers.isFetching ? "animate-spin" : undefined} />
            Actualiser
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="px-0">
          {drivers.isPending ? (
            <LoadingRows rows={6} />
          ) : drivers.isError ? (
            <div className="px-4">
              <ErrorState error={drivers.error} onRetry={() => drivers.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<Contact />}
                title="Aucun conducteur"
                description={
                  debouncedSearch ? "Aucun résultat pour cette recherche." : "Ajoutez votre premier conducteur."
                }
                action={
                  <Can permission="vehicle:write">
                    <Button size="sm" onClick={() => setCreateOpen(true)}>
                      <Plus data-icon="inline-start" />
                      Nouveau conducteur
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
                      <TableHead>Conducteur</TableHead>
                      {scoped ? null : <TableHead className="hidden md:table-cell">Organisation</TableHead>}
                      <TableHead className="hidden sm:table-cell">Véhicule</TableHead>
                      <TableHead className="hidden lg:table-cell">Permis</TableHead>
                      <TableHead className="hidden xl:table-cell">Téléphone</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="hidden xl:table-cell">Créé le</TableHead>
                      <TableHead className="w-12">
                        <span className="sr-only">Actions</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((d) => {
                      const meta = driverStatusMeta[d.status] ?? { label: d.status, tone: "neutral" as const };
                      const permis = licenseState(d.licenseExpiresOn);
                      return (
                        <TableRow key={d.id}>
                          <TableCell>
                            <Link
                              href={`/dashboard/driver/${d.id}`}
                              prefetch={false}
                              className="flex items-center gap-3 hover:underline"
                            >
                              <DriverAvatar name={d.fullName} photoUrl={d.photoUrl} />
                              <span className="flex flex-col">
                                <span className="font-medium">{d.fullName}</span>
                                {d.employeeCode ? (
                                  <span className="text-muted-foreground text-xs">{d.employeeCode}</span>
                                ) : null}
                              </span>
                            </Link>
                          </TableCell>
                          {scoped ? null : (
                            <TableCell className="hidden max-w-48 md:table-cell">
                              {d.organizationId ? (
                                <OrganizationCell organization={d.organization} />
                              ) : (
                                <StatusBadge tone="neutral" dot={false}>
                                  Vivier
                                </StatusBadge>
                              )}
                            </TableCell>
                          )}
                          <TableCell className="hidden sm:table-cell">
                            {d.vehicle ? (
                              <Link
                                href={`/dashboard/vehicles/${d.vehicle.id}`}
                                prefetch={false}
                                className="hover:underline"
                              >
                                {d.vehicle.registration}
                              </Link>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <div className="flex flex-col">
                              <span>{d.licenseCategories.length ? d.licenseCategories.join(" · ") : "—"}</span>
                              {permis ? (
                                <span
                                  className={
                                    permis === "expired" ? "text-destructive text-xs" : "text-amber-600 text-xs"
                                  }
                                >
                                  {permis === "expired" ? "Expiré" : "Expire"} le {formatDate(d.licenseExpiresOn)}
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground xl:table-cell">{d.phone ?? "—"}</TableCell>
                          <TableCell>
                            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                          </TableCell>
                          <TableCell className="hidden text-muted-foreground xl:table-cell">
                            {formatDate(d.createdAt)}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end">
                              <DriverRowActions driver={d} />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <PaginationBar
                meta={drivers.data?.meta}
                perPage={perPage}
                label="conducteurs"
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

      <DriverFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        defaultOrganizationId={organizationId ?? null}
        lockOrganization={Boolean(scoped)}
        onCreated={(created) => router.push(`/dashboard/driver/${created.id}`)}
      />
    </div>
  );

  if (scoped) return content;
  return (
    <DriverWorkspace view="list" actions={headerActions}>
      {content}
    </DriverWorkspace>
  );
}
