"use client";

import { useMemo, useState } from "react";

import { ArrowUpDown, Search, X } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatNumber } from "@/lib/format";
import {
  DRIVER_EVENT_TYPES,
  type DriverEvent,
  type DriverEventType,
  driverEventLabels,
} from "@/types/driver-performance";

type Severity = DriverEvent["severity"];

export const severityMeta: Record<Severity, { label: string; tone: "neutral" | "warning" | "danger"; rank: number }> = {
  critical: { label: "Critique", tone: "danger", rank: 0 },
  warning: { label: "Attention", tone: "warning", rank: 1 },
  info: { label: "Info", tone: "neutral", rank: 2 },
};

export function eventDetail(e: DriverEvent): string {
  if (e.eventType === "overspeed" && e.actualValue !== null) {
    return `${formatNumber(e.actualValue)} km/h${e.thresholdValue !== null ? ` (limite ${formatNumber(e.thresholdValue)} km/h)` : ""}`;
  }
  if (e.eventType === "parking_duration" && e.actualValue !== null)
    return `${formatNumber(e.actualValue)} min à l'arrêt`;
  return e.geofenceName ?? "—";
}

const ALL = "all";

const SORTS = [
  { value: "recent", label: "Plus récents d'abord" },
  { value: "oldest", label: "Plus anciens d'abord" },
  { value: "severity", label: "Gravité (critique d'abord)" },
  { value: "type", label: "Type d'événement" },
  { value: "vehicle", label: "Véhicule" },
] as const;
type Sort = (typeof SORTS)[number]["value"];

const time = (e: DriverEvent) => new Date(e.occurredAt).getTime();
const label = (t: DriverEventType) => driverEventLabels[t] ?? t;

function compare(sort: Sort) {
  return (a: DriverEvent, b: DriverEvent): number => {
    switch (sort) {
      case "oldest":
        return time(a) - time(b);
      case "severity":
        return (severityMeta[a.severity]?.rank ?? 9) - (severityMeta[b.severity]?.rank ?? 9) || time(b) - time(a);
      case "type":
        return label(a.eventType).localeCompare(label(b.eventType), "fr") || time(b) - time(a);
      case "vehicle":
        return a.registration.localeCompare(b.registration, "fr", { numeric: true }) || time(b) - time(a);
      default:
        return time(b) - time(a);
    }
  };
}

interface DriverEventsCardProps {
  events: DriverEvent[];
  /** Nom du conducteur et période, repris dans l'export. */
  driverName?: string;
  periodLabel?: string;
}

/**
 * Historique des événements de conduite d'un conducteur, filtrable (type,
 * gravité, véhicule, texte) et triable. Le filtrage se fait dans le
 * navigateur sur les événements de la période (200 plus récents).
 */
export function DriverEventsCard({ events, driverName, periodLabel }: DriverEventsCardProps) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState<DriverEventType | typeof ALL>(ALL);
  const [severity, setSeverity] = useState<Severity | typeof ALL>(ALL);
  const [vehicle, setVehicle] = useState<string>(ALL);
  const [sort, setSort] = useState<Sort>("recent");

  const presentTypes = useMemo(() => DRIVER_EVENT_TYPES.filter((t) => events.some((e) => e.eventType === t)), [events]);
  const vehicles = useMemo(
    () =>
      [...new Map(events.map((e) => [e.vehicleId, e.registration])).entries()].sort((a, b) =>
        a[1].localeCompare(b[1], "fr", { numeric: true }),
      ),
    [events],
  );

  const q = search.trim().toLowerCase();
  const rows = useMemo(
    () =>
      events
        .filter(
          (e) =>
            (type === ALL || e.eventType === type) &&
            (severity === ALL || e.severity === severity) &&
            (vehicle === ALL || e.vehicleId === vehicle) &&
            (!q ||
              `${e.registration} ${label(e.eventType)} ${eventDetail(e)} ${e.address ?? ""} ${e.geofenceName ?? ""}`
                .toLowerCase()
                .includes(q)),
        )
        .sort(compare(sort)),
    [events, type, severity, vehicle, q, sort],
  );

  const filtered = type !== ALL || severity !== ALL || vehicle !== ALL || q !== "";
  function reset() {
    setSearch("");
    setType(ALL);
    setSeverity(ALL);
    setVehicle(ALL);
  }

  const filters = [
    driverName ? `Conducteur : ${driverName}` : "",
    periodLabel ?? "",
    type !== ALL ? `Type : ${label(type)}` : "",
    severity !== ALL ? `Gravité : ${severityMeta[severity].label}` : "",
    vehicle !== ALL ? `Véhicule : ${vehicles.find(([id]) => id === vehicle)?.[1] ?? ""}` : "",
    q ? `Recherche : « ${search.trim()} »` : "",
    `Tri : ${SORTS.find((s) => s.value === sort)?.label ?? ""}`,
  ].filter(Boolean);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Événements de conduite</CardTitle>
        <CardDescription>
          Excès de vitesse, stationnements prolongés, conduite hors horaires, zones et points d'intérêt.
        </CardDescription>
        <CardAction>
          <ExportMenu<DriverEvent>
            title="Événements de conduite"
            filename="evenements-conducteur"
            filters={filters}
            getRows={() => rows}
            disabled={rows.length === 0}
            columns={[
              { header: "Date", value: (e) => e.occurredAt, format: "datetime", width: 18 },
              { header: "Événement", value: (e) => label(e.eventType), width: 26 },
              { header: "Véhicule", value: (e) => e.registration, width: 16 },
              { header: "Détail", value: (e) => eventDetail(e), width: 30 },
              { header: "Lieu", value: (e) => e.address ?? "", width: 40 },
              { header: "Gravité", value: (e) => severityMeta[e.severity]?.label ?? e.severity, width: 12 },
            ]}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-0">
        {events.length > 0 ? (
          <div className="flex flex-col gap-2 px-4 lg:flex-row lg:flex-wrap lg:items-center">
            <InputGroup className="lg:w-64">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Véhicule, lieu, zone…"
                aria-label="Rechercher dans les événements"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </InputGroup>
            <Select value={type} onValueChange={(v) => setType(v as DriverEventType | typeof ALL)}>
              <SelectTrigger className="lg:w-56" aria-label="Type d'événement">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL}>Tous les types</SelectItem>
                  {presentTypes.map((t) => (
                    <SelectItem key={t} value={t}>
                      {label(t)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select value={severity} onValueChange={(v) => setSeverity(v as Severity | typeof ALL)}>
              <SelectTrigger className="lg:w-40" aria-label="Gravité">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL}>Toutes gravités</SelectItem>
                  {(Object.keys(severityMeta) as Severity[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {severityMeta[s].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {vehicles.length > 1 ? (
              <Select value={vehicle} onValueChange={setVehicle}>
                <SelectTrigger className="lg:w-44" aria-label="Véhicule">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={ALL}>Tous les véhicules</SelectItem>
                    {vehicles.map(([id, registration]) => (
                      <SelectItem key={id} value={id}>
                        {registration}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
              <SelectTrigger className="lg:w-60" aria-label="Trier les événements">
                <ArrowUpDown className="size-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SORTS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2 lg:ml-auto">
              <span className="text-muted-foreground text-xs tabular-nums">
                {rows.length} / {events.length} événement{events.length > 1 ? "s" : ""}
              </span>
              {filtered ? (
                <Button variant="ghost" size="sm" onClick={reset}>
                  <X data-icon="inline-start" />
                  Réinitialiser
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}

        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted-foreground text-sm">
            {events.length === 0 ? "Aucun événement sur la période." : "Aucun événement ne correspond aux filtres."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[60rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Événement</TableHead>
                  <TableHead>Véhicule</TableHead>
                  <TableHead>Détail</TableHead>
                  <TableHead>Lieu</TableHead>
                  <TableHead>Gravité</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{formatDateTime(e.occurredAt)}</TableCell>
                    <TableCell className="font-medium">{label(e.eventType)}</TableCell>
                    <TableCell>{e.registration}</TableCell>
                    <TableCell className="max-w-72 whitespace-normal">{eventDetail(e)}</TableCell>
                    <TableCell className="max-w-64 whitespace-normal">{e.address ?? "—"}</TableCell>
                    <TableCell>
                      <StatusBadge tone={severityMeta[e.severity]?.tone ?? "neutral"}>
                        {severityMeta[e.severity]?.label ?? e.severity}
                      </StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
