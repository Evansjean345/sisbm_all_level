"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { cn } from "cn";
import { Bell, BellRing, Download, Eye, MapPin, RefreshCw, ShieldAlert, Siren } from "lucide-react";
import { toast } from "sonner";

import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PageHeader } from "@/components/page-header";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { useAlert, useAlerts, useChangeAlertStatus, useEventCatalogue } from "@/hooks/api/use-alerts";
import { getErrorMessage } from "@/lib/axios";
import { downloadCsv, formatDateTime, formatRelative } from "@/lib/format";
import {
  ALERT_STATUSES,
  ALERT_TRANSITIONS,
  type Alert,
  type AlertStatus,
  alertStatusMeta,
  EVENT_FAMILIES,
  EVENT_SEVERITIES,
  type EventFamily,
  type EventSeverity,
  eventFamilyLabels,
  eventSeverityMeta,
} from "@/types/alert";

const ALL = "all";

/**
 * Centre des alertes — toutes organisations.
 *
 * Les alertes sont créées AUTOMATIQUEMENT (événements cochés « Alerte » du
 * fichier Excel) ; les répétitions d'un même événement sur un même sujet sont
 * absorbées tant que l'alerte reste ouverte (`occurrences`). Aucune validation
 * n'est attendue (double validation supprimée, l'opérateur n'intervient plus) :
 * le super administrateur peut, s'il le souhaite, en assurer le suivi — prise
 * en compte, résolution, clôture, fausse alerte.
 */
export function AlertCenter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [organizationId, setOrganizationId] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<AlertStatus | typeof ALL>(ALL);
  const [severity, setSeverity] = useState<EventSeverity | typeof ALL>(ALL);
  const [family, setFamily] = useState<EventFamily | typeof ALL>(ALL);
  const [type, setType] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  // Alerte ouverte dans le panneau : `?alert=<id>` (lien depuis la fiche d'un incident).
  const selectedId = searchParams.get("alert");

  const catalogue = useEventCatalogue();
  const alerts = useAlerts({
    organizationId,
    status: status === ALL ? undefined : status,
    severity: severity === ALL ? undefined : severity,
    family: family === ALL ? undefined : family,
    type: type === ALL ? undefined : type,
    page,
    perPage,
  });
  // Alertes critiques encore ouvertes (nouvelles + prises en compte).
  const critiquesNouvelles = useAlerts({ organizationId, status: "new", severity: "critical", perPage: 1 });
  const critiquesVues = useAlerts({ organizationId, status: "acknowledged", severity: "critical", perPage: 1 });
  const rows = alerts.data?.data ?? [];
  const meta = alerts.data?.meta;
  const counts = meta?.counts;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;
  const critiques =
    critiquesNouvelles.data && critiquesVues.data
      ? critiquesNouvelles.data.meta.total + critiquesVues.data.meta.total
      : undefined;
  const filtresActifs = status !== ALL || severity !== ALL || family !== ALL || type !== ALL;

  const familles = (catalogue.data ?? []).filter((f) => family === ALL || f.family === family);
  // Événements qui se résolvent d'eux-mêmes au retour à la normale (colonne du fichier Excel).
  const autoResolus = new Set(
    (catalogue.data ?? []).flatMap((f) => f.events.filter((e) => e.autoResolves).map((e) => e.code)),
  );

  function ouvrir(id: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set("alert", id);
    else params.delete("alert");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const changerFiltre =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  function exporter() {
    downloadCsv(
      `alertes-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((a) => ({
        Déclenchée: formatDateTime(a.triggeredAt),
        Client: a.organization?.name ?? "",
        Véhicule: a.vehicle?.registration ?? "",
        Famille: a.family ? eventFamilyLabels[a.family] : "",
        Événement: a.label,
        Gravité: eventSeverityMeta[a.severity].label,
        Statut: alertStatusMeta[a.status].label,
        Occurrences: a.occurrences,
        Incident: a.incident?.reference ?? "",
        Latitude: a.location?.lat ?? "",
        Longitude: a.location?.lng ?? "",
      })),
    );
  }

  const onglets: Array<{ value: AlertStatus | typeof ALL; label: string; n: number | undefined }> = [
    { value: ALL, label: "Toutes", n: total },
    ...ALERT_STATUSES.map((s) => ({ value: s, label: alertStatusMeta[s].label, n: counts?.[s] })),
  ];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader
        title="Centre des alertes"
        description="Alertes créées automatiquement par les événements des boîtiers et du système. Les répétitions sont regroupées tant que l'alerte reste ouverte."
        actions={
          <>
            <OrganizationFilter value={organizationId} onChange={changerFiltre(setOrganizationId)} />
            <Button variant="outline" onClick={exporter} disabled={rows.length === 0}>
              <Download data-icon="inline-start" />
              Exporter
            </Button>
          </>
        }
      />

      <div className={metricGridClass}>
        <MetricCard icon={Bell} label="Alertes" value={total ?? "…"} hint="Tous statuts confondus" />
        <MetricCard icon={BellRing} label="Nouvelles" value={counts?.new ?? "…"} hint="Pas encore prises en compte" />
        <MetricCard
          icon={Eye}
          label="Prises en compte"
          value={counts?.acknowledged ?? "…"}
          hint="Vues, situation pas encore revenue à la normale"
        />
        <MetricCard
          icon={Siren}
          label="Critiques ouvertes"
          value={critiques ?? "…"}
          hint="Gravité critique, non traitées"
        />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Statut des alertes"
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
        <Button variant="outline" size="sm" onClick={() => alerts.refetch()} disabled={alerts.isFetching}>
          <RefreshCw data-icon="inline-start" className={alerts.isFetching ? "animate-spin" : undefined} />
          Actualiser
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 px-0">
          <div className="flex flex-wrap items-center gap-2 px-4">
            <Select
              value={family}
              onValueChange={(v) => {
                changerFiltre(setFamily)(v as EventFamily | typeof ALL);
                setType(ALL);
              }}
            >
              <SelectTrigger size="sm">
                <span className="text-muted-foreground">Famille :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value={ALL}>Toutes</SelectItem>
                  {EVENT_FAMILIES.map((f) => (
                    <SelectItem key={f} value={f}>
                      {eventFamilyLabels[f]}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <Select value={type} onValueChange={changerFiltre(setType)} disabled={catalogue.isPending}>
              <SelectTrigger size="sm" className="max-w-80">
                <span className="text-muted-foreground">Événement :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-80">
                <SelectGroup>
                  <SelectItem value={ALL}>Tous</SelectItem>
                </SelectGroup>
                {familles.map((f) => (
                  <SelectGroup key={f.family}>
                    <SelectLabel>{eventFamilyLabels[f.family]}</SelectLabel>
                    {f.events
                      .filter((e) => e.alert)
                      .map((e) => (
                        <SelectItem key={e.code} value={e.code}>
                          {e.label}
                        </SelectItem>
                      ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
            <Select value={severity} onValueChange={(v) => changerFiltre(setSeverity)(v as EventSeverity | typeof ALL)}>
              <SelectTrigger size="sm">
                <span className="text-muted-foreground">Gravité :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectItem value={ALL}>Toutes</SelectItem>
                  {EVENT_SEVERITIES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {eventSeverityMeta[s].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {filtresActifs ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatus(ALL);
                  setSeverity(ALL);
                  setFamily(ALL);
                  setType(ALL);
                  setPage(1);
                }}
              >
                Réinitialiser
              </Button>
            ) : null}
          </div>

          {alerts.isPending ? (
            <LoadingRows rows={8} />
          ) : alerts.isError ? (
            <div className="px-4">
              <ErrorState error={alerts.error} onRetry={() => alerts.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4">
              <EmptyState
                icon={<ShieldAlert />}
                title="Aucune alerte"
                description={
                  filtresActifs
                    ? "Aucune alerte ne correspond aux filtres."
                    : "Aucune alerte n'a encore été déclenchée."
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border-t">
                <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Déclenchée</TableHead>
                      <TableHead>Événement</TableHead>
                      <TableHead className="hidden md:table-cell">Client</TableHead>
                      <TableHead className="hidden lg:table-cell">Véhicule</TableHead>
                      <TableHead>Gravité</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead className="hidden xl:table-cell">Incident</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((a) => (
                      <TableRow
                        key={a.id}
                        className="cursor-pointer"
                        data-state={a.id === selectedId ? "selected" : undefined}
                        onClick={() => ouvrir(a.id)}
                      >
                        <TableCell className="whitespace-nowrap">
                          <div className="flex flex-col text-xs">
                            <span>{formatDateTime(a.triggeredAt)}</span>
                            <span className="text-muted-foreground">{formatRelative(a.triggeredAt)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="min-w-56 max-w-md whitespace-normal">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium">
                              {a.label}
                              {a.occurrences > 1 ? (
                                <span className="font-normal text-muted-foreground"> · {a.occurrences} fois</span>
                              ) : null}
                            </span>
                            <span className="line-clamp-1 text-muted-foreground text-xs" title={a.message ?? undefined}>
                              {a.family ? eventFamilyLabels[a.family] : null}
                              {a.message ? ` · ${a.message}` : null}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{a.organization?.name ?? "—"}</TableCell>
                        <TableCell className="hidden font-mono text-xs lg:table-cell">
                          {a.vehicle?.registration ?? <span className="font-sans text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={eventSeverityMeta[a.severity].tone} dot={false}>
                            {eventSeverityMeta[a.severity].label}
                          </StatusBadge>
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={alertStatusMeta[a.status].tone}>
                            {alertStatusMeta[a.status].label}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="hidden xl:table-cell">
                          {a.incident ? (
                            <Link
                              href={`/dashboard/incidents/${a.incident.id}`}
                              prefetch={false}
                              className="font-mono text-xs hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {a.incident.reference}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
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
                label="alertes"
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

      <AlertSheet
        alertId={selectedId}
        fromList={rows.find((a) => a.id === selectedId) ?? null}
        isAutoResolving={(type) => autoResolus.has(type)}
        onClose={() => ouvrir(null)}
      />
    </div>
  );
}

const AIDE_ACTION: Partial<Record<AlertStatus, string>> = {
  acknowledged: "L'alerte est vue : elle reste ouverte jusqu'au retour à la normale.",
  resolved: "La situation est revenue à la normale.",
  closed: "L'alerte est archivée et ne bouge plus.",
  false_positive: "Ce n'était pas un vrai problème : l'alerte est écartée.",
};

/** Panneau d'une alerte : détail, incident lié, suivi (statut et note). */
function AlertSheet({
  alertId,
  fromList,
  isAutoResolving,
  onClose,
}: {
  alertId: string | null;
  fromList: Alert | null;
  isAutoResolving: (type: string) => boolean;
  onClose: () => void;
}) {
  // La ligne de la liste s'affiche tout de suite ; la lecture de l'alerte couvre un lien direct.
  const detail = useAlert(alertId);
  const alert = detail.data ?? fromList;
  const change = useChangeAlertStatus();
  const [note, setNote] = useState("");

  useEffect(() => {
    if (alertId) setNote("");
  }, [alertId]);

  function agir(target: AlertStatus) {
    if (!alert) return;
    change.mutate(
      { id: alert.id, payload: { status: target, note: note.trim() || null } },
      {
        onSuccess: () => {
          toast.success(`Alerte : ${alertStatusMeta[target].label.toLowerCase()}`, { description: alert.label });
          setNote("");
          void detail.refetch();
        },
        onError: (error) => toast.error("Action impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  const suivants = alert ? ALERT_TRANSITIONS[alert.status] : [];

  return (
    <Sheet open={Boolean(alertId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full sm:max-w-lg">
        {alert ? (
          <>
            <SheetHeader>
              <SheetTitle className="flex flex-wrap items-center gap-2">
                {alert.label}
                <StatusBadge tone={eventSeverityMeta[alert.severity].tone} dot={false}>
                  {eventSeverityMeta[alert.severity].label}
                </StatusBadge>
              </SheetTitle>
              <SheetDescription>
                {formatDateTime(alert.triggeredAt)} ({formatRelative(alert.triggeredAt)})
              </SheetDescription>
            </SheetHeader>
            <ScrollArea className="min-h-0 flex-1">
              <div className="flex flex-col gap-4 px-4 pb-6">
                {alert.message ? <p className="rounded-lg border bg-muted/40 p-3 text-sm">{alert.message}</p> : null}
                <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 rounded-lg border p-3 text-sm">
                  <dt className="text-muted-foreground">Statut</dt>
                  <dd>
                    <StatusBadge tone={alertStatusMeta[alert.status].tone}>
                      {alertStatusMeta[alert.status].label}
                    </StatusBadge>
                  </dd>
                  <dt className="text-muted-foreground">Client</dt>
                  <dd>{alert.organization?.name ?? "—"}</dd>
                  <dt className="text-muted-foreground">Véhicule</dt>
                  <dd>
                    {alert.vehicle ? (
                      <Link
                        className="font-mono hover:underline"
                        href={`/dashboard/vehicles/${alert.vehicle.id}`}
                        prefetch={false}
                      >
                        {alert.vehicle.registration}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </dd>
                  <dt className="text-muted-foreground">Famille</dt>
                  <dd>{alert.family ? eventFamilyLabels[alert.family] : "—"}</dd>
                  <dt className="text-muted-foreground">Occurrences</dt>
                  <dd>
                    {alert.occurrences}
                    {alert.lastOccurredAt && alert.occurrences > 1 ? (
                      <span className="text-muted-foreground"> · dernière {formatRelative(alert.lastOccurredAt)}</span>
                    ) : null}
                  </dd>
                  <dt className="text-muted-foreground">Localisation</dt>
                  <dd className="flex items-start gap-1">
                    {alert.location ? (
                      <>
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                        <span>
                          {alert.location.lat.toFixed(5)}, {alert.location.lng.toFixed(5)}
                          <a
                            className="block text-primary text-xs hover:underline"
                            href={`https://www.openstreetmap.org/?mlat=${alert.location.lat}&mlon=${alert.location.lng}#map=16/${alert.location.lat}/${alert.location.lng}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Voir sur la carte
                          </a>
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </dd>
                  <dt className="text-muted-foreground">Prise en compte</dt>
                  <dd>{formatDateTime(alert.acknowledgedAt)}</dd>
                  <dt className="text-muted-foreground">Résolue</dt>
                  <dd>{formatDateTime(alert.resolvedAt)}</dd>
                  {alert.resolutionNote ? (
                    <>
                      <dt className="text-muted-foreground">Note</dt>
                      <dd className="whitespace-pre-line">{alert.resolutionNote}</dd>
                    </>
                  ) : null}
                  <dt className="text-muted-foreground">Incident</dt>
                  <dd>
                    {alert.incident ? (
                      <Link
                        className="font-mono hover:underline"
                        href={`/dashboard/incidents/${alert.incident.id}`}
                        prefetch={false}
                      >
                        {alert.incident.reference}
                      </Link>
                    ) : (
                      "Aucun"
                    )}
                  </dd>
                </dl>

                {suivants.length > 0 ? (
                  <div className="flex flex-col gap-3 rounded-lg border p-3">
                    <p className="text-muted-foreground text-xs">
                      {isAutoResolving(alert.type)
                        ? "Aucune action n’est requise : cette alerte se résout d’elle-même quand la situation revient à la normale. Le suivi ci-dessous est facultatif."
                        : "Aucune validation n’est requise : l’alerte a été traitée automatiquement. Le suivi ci-dessous est facultatif."}
                    </p>
                    <Field className="gap-1.5">
                      <FieldLabel htmlFor="alert-note">Note (facultative)</FieldLabel>
                      <Textarea
                        id="alert-note"
                        rows={2}
                        maxLength={2000}
                        value={note}
                        placeholder="Ex. : client joint, situation sous contrôle."
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      {suivants.map((s) => (
                        <Button
                          key={s}
                          size="sm"
                          title={AIDE_ACTION[s]}
                          variant={s === "acknowledged" ? "default" : s === "false_positive" ? "ghost" : "outline"}
                          disabled={change.isPending}
                          onClick={() => agir(s)}
                        >
                          {alertStatusMeta[s].action}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Alerte {alertStatusMeta[alert.status].label.toLowerCase()} : plus aucune action.
                  </p>
                )}
              </div>
            </ScrollArea>
          </>
        ) : detail.isError ? (
          <div className="p-4">
            <SheetHeader className="px-0">
              <SheetTitle>Alerte introuvable</SheetTitle>
            </SheetHeader>
            <ErrorState error={detail.error} onRetry={() => detail.refetch()} />
          </div>
        ) : (
          <div className="p-4">
            <SheetHeader className="px-0">
              <SheetTitle>Chargement…</SheetTitle>
            </SheetHeader>
            <LoadingRows rows={6} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
