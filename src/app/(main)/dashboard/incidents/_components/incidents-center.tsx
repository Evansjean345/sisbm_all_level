"use client";

import { useState } from "react";

import Link from "next/link";

import { CircleCheck, Download, Plus, RefreshCw, Search } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OrganizationCell, OrganizationFilter } from "@/features/common/organization/organization-select";
import { useIncidents } from "@/hooks/api/use-incidents";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { downloadCsv, formatDateTime } from "@/lib/format";
import {
  declarationNatureLabel,
  INCIDENT_CATEGORIES,
  INCIDENT_PANELS,
  INCIDENT_SEVERITIES,
  INCIDENT_SOURCES,
  INCIDENT_STATUSES,
  type Incident,
  type IncidentCategory,
  type IncidentPanel,
  type IncidentSeverity,
  type IncidentSource,
  type IncidentStatus,
  incidentCategoryLabels,
  incidentPanelMeta,
  incidentSeverityMeta,
  incidentSourceMeta,
  incidentStatusMeta,
} from "@/types/incident";

import { useOrganizationLookup } from "./use-organization-names";

const ALL = "all";
type SourceFilter = IncidentSource | typeof ALL;
type PanelFilter = IncidentPanel | typeof ALL;

/** Qui a ouvert le dossier : déclarant du client, super administrateur ou la chaîne automatique. */
function ouvertPar(i: Incident): string {
  if (i.declaration) return `${i.declaration.reporterName} (client)`;
  if (i.openedBy) return i.openedBy.fullName;
  return "Automatique";
}

/**
 * Gestion des incidents — tous les dossiers de toutes les organisations
 * (style de la maquette sisbm_interne, données de l'API).
 *
 * Les dossiers sont ouverts automatiquement par la chaîne événement → alerte →
 * incident (événements cochés « Gestion incident »), sans validation : la double
 * validation est supprimée, l'opérateur n'intervient plus. Le super
 * administrateur peut aussi en ouvrir à la main ou en déclarer pour un client,
 * et les suit jusqu'à la clôture : prise en charge, résolution, notes de suivi.
 */
export function IncidentsCenter() {
  const client = useOrganizationLookup();
  const [search, setSearch] = useState("");
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [status, setStatus] = useState<IncidentStatus | typeof ALL>(ALL);
  const [severity, setSeverity] = useState<IncidentSeverity | typeof ALL>(ALL);
  const [category, setCategory] = useState<IncidentCategory | typeof ALL>(ALL);
  const [source, setSource] = useState<SourceFilter>("client_report");
  const [panel, setPanel] = useState<PanelFilter>(ALL);
  const [vehicleId, setVehicleId] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const debounced = useDebouncedValue(search.trim());
  const vehicles = useVehicles({ organizationId, perPage: 100 });

  const incidents = useIncidents({
    page,
    perPage,
    search: debounced || undefined,
    organizationId,
    status: status === ALL ? undefined : status,
    severity: severity === ALL ? undefined : severity,
    category: category === ALL ? undefined : category,
    source: source === ALL ? undefined : source,
    panel: panel === ALL ? undefined : panel,
    vehicleId: vehicleId === ALL ? undefined : vehicleId,
    from: from || undefined,
    to: to || undefined,
  });
  const rows = incidents.data?.data ?? [];
  const meta = incidents.data?.meta;
  // Compteurs : par origine (sans filtre d'origine) et par statut (dans l'origine choisie).
  const sources = meta?.sources;
  const toutesOrigines = sources ? Object.values(sources).reduce((a, b) => a + b, 0) : undefined;
  const counts = meta?.counts;
  const parVue = (p: IncidentPanel) =>
    counts ? incidentPanelMeta[p].statuses.reduce((n, s) => n + counts[s], 0) : undefined;
  const toutesVues = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;
  const reset = () => setPage(1);

  function exporter() {
    downloadCsv(
      `incidents-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((i) => ({
        reference: i.reference,
        client: client(i.organizationId)?.name ?? i.organizationId,
        vehicule: i.vehicle?.registration ?? "",
        origine: incidentSourceMeta[i.source].short,
        incident: i.title,
        categorie: incidentCategoryLabels[i.category],
        nature_declaree: i.declaration ? declarationNatureLabel(i.declaration.nature) : "",
        declarant: i.declaration ? `${i.declaration.reporterName} (${i.declaration.reporterContact})` : "",
        priorite: incidentSeverityMeta[i.severity].label,
        survenu: formatDateTime(i.occurredAt),
        creation: formatDateTime(i.openedAt),
        ouvert_par: ouvertPar(i),
        statut: incidentStatusMeta[i.status].label,
        resolution: i.resolution ?? "",
      })),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestion des incidents"
        description="Anomalies et situations qui demandent une intervention, de l'ouverture à la clôture."
        actions={
          <>
            <Button variant="outline" disabled={rows.length === 0} onClick={exporter}>
              <Download data-icon="inline-start" />
              Exporter
            </Button>
            <Button asChild>
              <Link href="/dashboard/incidents/new" prefetch={false}>
                <Plus data-icon="inline-start" />
                Nouvel incident
              </Link>
            </Button>
          </>
        }
      />

      <Tabs
        value={source}
        onValueChange={(value) => {
          setSource(value as SourceFilter);
          reset();
        }}
      >
        <TabsList className="grid min-h-16 w-full grid-cols-2 sm:min-h-8 sm:grid-cols-4">
          {INCIDENT_SOURCES.map((s) => (
            <TabsTrigger key={s} value={s} className="min-w-0 gap-2 px-2 text-center text-xs leading-tight sm:text-sm">
              <span className="sm:hidden">{SOURCE_COURT[s]}</span>
              <span className="hidden sm:inline">{incidentSourceMeta[s].label}</span>
              <Badge variant="secondary">{sources?.[s] ?? "—"}</Badge>
            </TabsTrigger>
          ))}
          <TabsTrigger value={ALL} className="min-w-0 gap-2 px-2 text-center text-xs leading-tight sm:text-sm">
            Tous les incidents
            <Badge variant="secondary">{toutesOrigines ?? "—"}</Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-xs">Suivi du traitement</p>
        <Tabs
          value={panel}
          className="w-full"
          onValueChange={(value) => {
            setPanel(value as PanelFilter);
            reset();
          }}
        >
          <div className="overflow-x-auto">
            <TabsList variant="line" className="h-auto w-max min-w-full justify-start">
              {INCIDENT_PANELS.map((p) => (
                <TabsTrigger key={p} value={p} className="gap-2 px-3">
                  {incidentPanelMeta[p].label}
                  <Badge variant="secondary">{parVue(p) ?? "—"}</Badge>
                </TabsTrigger>
              ))}
              <TabsTrigger value={ALL} className="gap-2 px-3">
                Tous
                <Badge variant="secondary">{toutesVues ?? "—"}</Badge>
              </TabsTrigger>
            </TabsList>
          </div>
        </Tabs>
      </div>

      <Card size="sm">
        <CardContent className="grid gap-3 xl:grid-cols-[minmax(18rem,0.85fr)_minmax(0,2fr)]">
          <InputGroup className="min-w-0 self-start">
            <InputGroupInput
              placeholder="Référence, titre, immatriculation…"
              aria-label="Rechercher un incident"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                reset();
              }}
            />
            <InputGroupAddon>
              <Search />
            </InputGroupAddon>
          </InputGroup>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            <OrganizationFilter
              className="col-span-full w-full min-w-0 xl:col-span-1"
              value={organizationId}
              onChange={(id) => {
                setOrganizationId(id);
                setVehicleId(ALL);
                reset();
              }}
            />
            <Filter
              label="Statut"
              value={status}
              onChange={(v) => {
                setStatus(v as IncidentStatus | typeof ALL);
                reset();
              }}
              options={INCIDENT_STATUSES.map((s) => [s, incidentStatusMeta[s].label])}
            />
            <Filter
              label="Priorité"
              value={severity}
              onChange={(v) => {
                setSeverity(v as IncidentSeverity | typeof ALL);
                reset();
              }}
              options={INCIDENT_SEVERITIES.map((s) => [s, incidentSeverityMeta[s].label])}
            />
            <Filter
              label="Catégorie"
              value={category}
              onChange={(v) => {
                setCategory(v as IncidentCategory | typeof ALL);
                reset();
              }}
              options={INCIDENT_CATEGORIES.map((c) => [c, incidentCategoryLabels[c]])}
            />
            <Filter
              label="Véhicule"
              value={vehicleId}
              onChange={(v) => {
                setVehicleId(v);
                reset();
              }}
              options={(vehicles.data?.data ?? []).map((v) => [
                v.id,
                `${v.registration} · ${v.organization?.name ?? client(v.organizationId)?.name ?? "Client"}`,
              ])}
            />
            <div className="hidden xl:block" />
            <FieldSet className="col-span-full gap-2 xl:col-span-2">
              <FieldLegend variant="label" className="mb-0 text-muted-foreground">
                Période d'ouverture
              </FieldLegend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field className="gap-1">
                  <FieldLabel htmlFor="incident-filter-from" className="text-muted-foreground text-xs">
                    Du
                  </FieldLabel>
                  <Input
                    id="incident-filter-from"
                    type="date"
                    max={to || undefined}
                    value={from}
                    onChange={(event) => {
                      setFrom(event.target.value);
                      reset();
                    }}
                  />
                </Field>
                <Field className="gap-1">
                  <FieldLabel htmlFor="incident-filter-to" className="text-muted-foreground text-xs">
                    Au
                  </FieldLabel>
                  <Input
                    id="incident-filter-to"
                    type="date"
                    min={from || undefined}
                    value={to}
                    onChange={(event) => {
                      setTo(event.target.value);
                      reset();
                    }}
                  />
                </Field>
              </div>
            </FieldSet>
            <div className="col-span-full flex items-end justify-end xl:col-span-1">
              <Button variant="outline" size="sm" onClick={() => incidents.refetch()} disabled={incidents.isFetching}>
                <RefreshCw data-icon="inline-start" className={incidents.isFetching ? "animate-spin" : undefined} />
                Actualiser
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="px-0">
          {incidents.isPending ? (
            <LoadingRows rows={6} />
          ) : incidents.isError ? (
            <div className="px-4">
              <ErrorState error={incidents.error} onRetry={() => incidents.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<CircleCheck />}
                title="Aucun incident"
                description="Aucun incident pour ces filtres."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="**:data-[slot='table-cell']:px-3 **:data-[slot='table-head']:px-3">
                <TableHeader>
                  <TableRow>
                    <TableHead>Référence</TableHead>
                    <TableHead className="hidden md:table-cell">Client</TableHead>
                    <TableHead className="hidden sm:table-cell">Véhicule</TableHead>
                    <TableHead>Origine</TableHead>
                    <TableHead>Incident</TableHead>
                    <TableHead>Priorité</TableHead>
                    <TableHead className="hidden lg:table-cell">Création</TableHead>
                    <TableHead className="hidden lg:table-cell">Ouvert par</TableHead>
                    <TableHead>Statut</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/incidents/${i.id}`}
                          prefetch={false}
                          className="font-mono text-xs hover:underline"
                        >
                          {i.reference}
                        </Link>
                      </TableCell>
                      <TableCell className="hidden max-w-44 md:table-cell">
                        <OrganizationCell organization={client(i.organizationId)} />
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs sm:table-cell">
                        {i.vehicle?.registration ?? "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={incidentSourceMeta[i.source].tone}>
                          {incidentSourceMeta[i.source].short}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="min-w-60 max-w-80 whitespace-normal">
                        <span className="font-medium">{i.title}</span>
                        <span className="block text-muted-foreground text-xs">
                          {incidentCategoryLabels[i.category]} · survenu le {formatDateTime(i.occurredAt)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={incidentSeverityMeta[i.severity].tone}>
                          {incidentSeverityMeta[i.severity].label}
                        </StatusBadge>
                      </TableCell>
                      <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">
                        {formatDateTime(i.openedAt)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {i.openedBy || i.declaration ? (
                          ouvertPar(i)
                        ) : (
                          <span className="text-muted-foreground">{ouvertPar(i)}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={incidentStatusMeta[i.status].tone}>
                          {incidentStatusMeta[i.status].label}
                        </StatusBadge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {rows.length > 0 && meta ? (
            <PaginationBar
              meta={{
                total: meta.total,
                perPage: meta.perPage,
                currentPage: meta.page,
                lastPage: Math.max(1, Math.ceil(meta.total / meta.perPage)),
              }}
              perPage={perPage}
              label="incidents"
              onPageChange={setPage}
              onPerPageChange={(n) => {
                setPerPage(n);
                reset();
              }}
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

/** Libellés courts des onglets d'origine sur mobile. */
const SOURCE_COURT: Record<IncidentSource, string> = {
  client_report: "Clients",
  sisbm_report: "SuperAdmin",
  alert_center: "Alertes auto",
};

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<[string, string]>;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className="w-full min-w-0" aria-label={`Filtrer par ${label.toLowerCase()}`}>
        <span className="text-muted-foreground">{label} :</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="max-h-72">
        <SelectGroup>
          <SelectItem value={ALL}>Tous</SelectItem>
          {options.map(([v, l]) => (
            <SelectItem key={v} value={v}>
              {l}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
