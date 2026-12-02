"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { cn } from "cn";
import {
  CircleCheck,
  Download,
  FolderOpen,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Timer,
  TriangleAlert,
} from "lucide-react";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { useIncidents } from "@/hooks/api/use-incidents";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { downloadCsv, formatDateTime, formatRelative } from "@/lib/format";
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  type IncidentCategory,
  type IncidentSeverity,
  type IncidentStatus,
  incidentCategoryLabels,
  incidentSeverityMeta,
  incidentStatusMeta,
} from "@/types/incident";

import { IncidentFormDialog } from "../../space_clients/_components/incident-form-dialog";
import { useOrganizationNames } from "./use-organization-names";

const ALL = "all";

/**
 * Gestion des incidents — tous les dossiers de toutes les organisations.
 *
 * Les dossiers sont ouverts automatiquement par la chaîne événement → alerte →
 * incident (événements cochés « Gestion incident »), sans validation : la double
 * validation est supprimée, l'opérateur n'intervient plus. Le super
 * administrateur peut aussi en ouvrir à la main ou en déclarer pour un client,
 * et les suit jusqu'à la clôture : prise en charge, résolution, notes de suivi.
 */
export function IncidentsCenter() {
  const router = useRouter();
  const nomClient = useOrganizationNames();
  const [organizationId, setOrganizationId] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<IncidentStatus | typeof ALL>(ALL);
  const [severity, setSeverity] = useState<IncidentSeverity | typeof ALL>(ALL);
  const [category, setCategory] = useState<IncidentCategory | typeof ALL>(ALL);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [createOpen, setCreateOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());

  const incidents = useIncidents({
    organizationId,
    status: status === ALL ? undefined : status,
    severity: severity === ALL ? undefined : severity,
    category: category === ALL ? undefined : category,
    search: debouncedSearch || undefined,
    page,
    perPage,
  });
  // Dossiers critiques encore ouverts (indépendant des filtres de statut et de gravité).
  const critiquesOuverts = useIncidents({ organizationId, status: "open", severity: "critical", perPage: 1 });
  const rows = incidents.data?.data ?? [];
  const meta = incidents.data?.meta;
  const counts = meta?.counts;
  const tous = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;
  const filtresActifs = status !== ALL || severity !== ALL || category !== ALL || Boolean(debouncedSearch);

  const onglets: Array<{ value: IncidentStatus | typeof ALL; label: string; n: number | undefined }> = [
    { value: ALL, label: "Tous", n: tous },
    ...INCIDENT_STATUSES.map((s) => ({ value: s, label: incidentStatusMeta[s].label, n: counts?.[s] })),
  ];

  function exporter() {
    downloadCsv(
      `incidents-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((i) => ({
        Référence: i.reference,
        Client: nomClient(i.organizationId) ?? i.organizationId,
        Titre: i.title,
        Catégorie: incidentCategoryLabels[i.category],
        Gravité: incidentSeverityMeta[i.severity].label,
        Statut: incidentStatusMeta[i.status].label,
        Véhicule: i.vehicle?.registration ?? "",
        "Survenu le": formatDateTime(i.occurredAt),
        "Ouvert le": formatDateTime(i.openedAt),
        "Ouvert par": i.openedBy?.fullName ?? "Automatique",
        Déclarant: i.declaration ? `${i.declaration.reporterName} (${i.declaration.reporterContact})` : "",
        Résolution: i.resolution ?? "",
      })),
    );
  }

  const changerFiltre =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Gestion des incidents"
        description="Dossiers ouverts automatiquement par les événements « Gestion incident » ou déclarés à la main, suivis jusqu'à la clôture."
        actions={
          <>
            <OrganizationFilter value={organizationId} onChange={changerFiltre(setOrganizationId)} />
            <Button variant="outline" onClick={exporter} disabled={rows.length === 0}>
              <Download data-icon="inline-start" />
              Exporter
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus data-icon="inline-start" />
              Nouvel incident
            </Button>
          </>
        }
      />

      <div className={metricGridClass}>
        <MetricCard
          icon={FolderOpen}
          label="Ouverts"
          value={counts?.open ?? "…"}
          hint="En attente de prise en charge"
        />
        <MetricCard
          icon={Timer}
          label="En cours"
          value={counts?.in_progress ?? "…"}
          hint="Pris en charge par l’équipe SISBM"
        />
        <MetricCard
          icon={ShieldAlert}
          label="Critiques ouverts"
          value={critiquesOuverts.data?.meta.total ?? "…"}
          hint="Gravité critique, pas encore pris en charge"
        />
        <MetricCard
          icon={CircleCheck}
          label="Résolus ou clos"
          value={counts ? counts.resolved + counts.closed : "…"}
          hint={tous !== undefined ? `Sur ${tous} dossier${tous > 1 ? "s" : ""}` : undefined}
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Statut des incidents"
          className="flex flex-wrap gap-1 self-start rounded-lg bg-muted-foreground/10 p-1"
        >
          {onglets.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={status === f.value}
              onClick={() => changerFiltre(setStatus)(f.value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium text-sm transition-colors",
                status === f.value
                  ? "bg-background text-foreground shadow-xs"
                  : "text-foreground/80 hover:bg-background/60",
              )}
            >
              {f.label}
              <span className="text-muted-foreground tabular-nums">{f.n ?? "…"}</span>
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => incidents.refetch()} disabled={incidents.isFetching}>
          <RefreshCw data-icon="inline-start" className={incidents.isFetching ? "animate-spin" : undefined} />
          Actualiser
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 px-0">
          <div className="flex flex-col gap-3 px-4 xl:flex-row xl:items-center">
            <InputGroup className="md:max-w-lg">
              <InputGroupInput
                placeholder="Titre, référence ou immatriculation…"
                aria-label="Rechercher un incident"
                value={search}
                onChange={(e) => changerFiltre(setSearch)(e.target.value)}
              />
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
            </InputGroup>
            <div className="flex flex-1 flex-wrap items-center gap-2 xl:justify-end">
              <Select
                value={severity}
                onValueChange={(v) => changerFiltre(setSeverity)(v as IncidentSeverity | typeof ALL)}
              >
                <SelectTrigger size="sm">
                  <span className="text-muted-foreground">Gravité :</span>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                  <SelectGroup>
                    <SelectItem value={ALL}>Toutes</SelectItem>
                    {INCIDENT_SEVERITIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {incidentSeverityMeta[s].label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <Select
                value={category}
                onValueChange={(v) => changerFiltre(setCategory)(v as IncidentCategory | typeof ALL)}
              >
                <SelectTrigger size="sm">
                  <span className="text-muted-foreground">Catégorie :</span>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                  <SelectGroup>
                    <SelectItem value={ALL}>Toutes</SelectItem>
                    {INCIDENT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {incidentCategoryLabels[c]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          {incidents.isPending ? (
            <LoadingRows rows={8} />
          ) : incidents.isError ? (
            <div className="px-4">
              <ErrorState error={incidents.error} onRetry={() => incidents.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<TriangleAlert />}
                title="Aucun incident"
                description={
                  filtresActifs ? "Aucun dossier ne correspond aux filtres." : "Aucun incident n'a encore été ouvert."
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border-t">
                <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Référence</TableHead>
                      <TableHead>Incident</TableHead>
                      <TableHead className="hidden md:table-cell">Client</TableHead>
                      <TableHead className="hidden lg:table-cell">Véhicule</TableHead>
                      <TableHead>Gravité</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="hidden xl:table-cell">Ouvert</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((i) => (
                      <TableRow
                        key={i.id}
                        className="cursor-pointer"
                        onClick={() => router.push(`/dashboard/incidents/${i.id}`)}
                      >
                        <TableCell>
                          <Link
                            href={`/dashboard/incidents/${i.id}`}
                            prefetch={false}
                            className="font-medium font-mono text-xs hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {i.reference}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-56 max-w-md whitespace-normal">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium">{i.title}</span>
                            <span className="text-muted-foreground text-xs">
                              {incidentCategoryLabels[i.category]} · survenu {formatRelative(i.occurredAt)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{nomClient(i.organizationId) ?? "—"}</TableCell>
                        <TableCell className="hidden font-mono text-xs lg:table-cell">
                          {i.vehicle?.registration ?? <span className="font-sans text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={incidentSeverityMeta[i.severity].tone} dot={false}>
                            {incidentSeverityMeta[i.severity].label}
                          </StatusBadge>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={incidentStatusMeta[i.status].tone}>
                            {incidentStatusMeta[i.status].label}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground xl:table-cell">
                          <div className="flex flex-col text-xs">
                            <span>{formatDateTime(i.openedAt)}</span>
                            <span>
                              {i.declaration
                                ? `déclaré pour le client (${i.declaration.reporterName})`
                                : i.openedBy
                                  ? `par ${i.openedBy.fullName}`
                                  : "automatiquement"}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <PaginationBar
                meta={
                  meta
                    ? {
                        total: meta.total,
                        perPage: meta.perPage,
                        currentPage: meta.page,
                        lastPage: Math.max(1, Math.ceil(meta.total / meta.perPage)),
                      }
                    : undefined
                }
                perPage={perPage}
                label="incidents"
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

      <IncidentFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(incident) => router.push(`/dashboard/incidents/${incident.id}`)}
      />
    </div>
  );
}
