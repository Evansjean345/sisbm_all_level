"use client";

import { useState } from "react";

import { cn } from "cn";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useEventReportPreview, useExportEventReport } from "@/hooks/api/use-event-reports";
import { getErrorMessage } from "@/lib/axios";
import {
  EVENT_FAMILIES,
  EVENT_SEVERITIES,
  type EventSeverity,
  eventFamilyLabels,
  eventSeverityMeta,
} from "@/types/alert";
import {
  EVENT_REPORT_FORMAT_LABELS,
  type EventReportFormat,
  type EventReportPreview,
  type EventReportRequest,
} from "@/types/event-report";

/** AAAA-MM-JJ en UTC (heure légale d'Abidjan). */
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

const JOUR_MS = 86_400_000;

export interface ReportPeriod {
  from: string;
  to: string;
}

/** Période par défaut : les 30 derniers jours, aujourd'hui compris. */
export function defaultReportPeriod(): ReportPeriod {
  const aujourdhui = new Date();
  return { from: isoDay(new Date(aujourdhui.getTime() - 29 * JOUR_MS)), to: isoDay(aujourdhui) };
}

/** Problème de période (même règle que l'API : début ≤ fin, `maxDays` jours au plus). */
export function reportPeriodProblem(p: ReportPeriod, maxDays: number): string | null {
  if (!p.from || !p.to) return "Choisissez une date de début et une date de fin.";
  const debut = Date.parse(`${p.from}T00:00:00Z`);
  const fin = Date.parse(`${p.to}T23:59:59.999Z`);
  if (Number.isNaN(debut) || Number.isNaN(fin)) return "Période invalide.";
  if (debut > fin) return "La date de début doit précéder la date de fin.";
  if (fin - debut > maxDays * JOUR_MS) return `La période d'un rapport est limitée à ${maxDays} jours.`;
  return null;
}

function raccourcis(): Array<{ label: string; period: ReportPeriod }> {
  const now = new Date();
  const jour = (n: number) => isoDay(new Date(now.getTime() - n * JOUR_MS));
  const debutMois = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const debutMoisPrecedent = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const finMoisPrecedent = new Date(debutMois.getTime() - JOUR_MS);
  return [
    { label: "Aujourd'hui", period: { from: jour(0), to: jour(0) } },
    { label: "7 jours", period: { from: jour(6), to: jour(0) } },
    { label: "30 jours", period: { from: jour(29), to: jour(0) } },
    { label: "Ce mois-ci", period: { from: isoDay(debutMois), to: jour(0) } },
    { label: "Mois dernier", period: { from: isoDay(debutMoisPrecedent), to: isoDay(finMoisPrecedent) } },
  ];
}

/** Période du rapport : deux dates (bornes incluses) et des raccourcis. */
export function ReportPeriodField({
  value,
  onChange,
  problem,
}: {
  value: ReportPeriod;
  onChange: (value: ReportPeriod) => void;
  problem: string | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-40 gap-1.5">
          <FieldLabel htmlFor="report-from">Du</FieldLabel>
          <Input
            id="report-from"
            type="date"
            value={value.from}
            max={value.to || undefined}
            onChange={(e) => onChange({ ...value, from: e.target.value })}
          />
        </Field>
        <Field className="w-40 gap-1.5">
          <FieldLabel htmlFor="report-to">Au</FieldLabel>
          <Input
            id="report-to"
            type="date"
            value={value.to}
            min={value.from || undefined}
            onChange={(e) => onChange({ ...value, to: e.target.value })}
          />
        </Field>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          {raccourcis().map((r) => {
            const actif = r.period.from === value.from && r.period.to === value.to;
            return (
              <Button
                key={r.label}
                type="button"
                size="sm"
                variant={actif ? "secondary" : "ghost"}
                onClick={() => onChange(r.period)}
              >
                {r.label}
              </Button>
            );
          })}
        </div>
      </div>
      {problem ? <p className="text-destructive text-sm">{problem}</p> : null}
    </div>
  );
}

/** Aperçu du rapport : volumes (total, gravités, familles), filtres et premières lignes. */
export function ReportPreview({ request }: { request: EventReportRequest | null }) {
  const preview = useEventReportPreview(request);
  const data = preview.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Aperçu
          {data ? <Badge variant="secondary">{data.totals.total.toLocaleString("fr-FR")} événements</Badge> : null}
          {preview.isFetching ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
        </CardTitle>
        <CardDescription>
          {data ? data.filterLines.join(" · ") : "Les filtres choisis s'appliquent à l'aperçu et au fichier exporté."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {request === null ? (
          <EmptyState title="Complétez les filtres" description="L'aperçu s'affiche dès que le rapport est valide." />
        ) : null}
        {request !== null && preview.isError ? (
          <ErrorState error={preview.error} onRetry={() => preview.refetch()} title="Aperçu indisponible" />
        ) : null}
        {request !== null && !preview.isError && !data ? <LoadingRows rows={4} /> : null}
        {request !== null && !preview.isError && data ? (
          <>
            <ReportTotals preview={data} />
            {data.rows.length === 0 ? (
              <EmptyState title="Aucun événement" description="Aucun événement ne correspond à ces filtres." />
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {data.columns.map((c) => (
                        <TableHead key={c.key} className="whitespace-nowrap">
                          {c.label}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.rows.map((ligne, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: lignes d'aperçu sans identifiant
                      <TableRow key={i}>
                        {ligne.map((cellule, k) => (
                          <TableCell
                            key={data.columns[k].key}
                            className={cn(
                              "max-w-72 truncate",
                              data.columns[k].key === "severity" &&
                                cellule === "Critique" &&
                                "font-medium text-destructive",
                            )}
                            title={cellule}
                          >
                            {cellule || "—"}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            {data.totals.total > data.rows.length ? (
              <p className="text-muted-foreground text-xs">
                {data.rows.length} premiers événements affichés sur {data.totals.total.toLocaleString("fr-FR")} : le
                fichier exporté contient tous les événements (jusqu'à {data.maxRows.xlsx.toLocaleString("fr-FR")} en
                Excel, {data.maxRows.pdf.toLocaleString("fr-FR")} en PDF).
              </p>
            ) : null}
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}

const COULEUR_GRAVITE: Record<EventSeverity, string | undefined> = {
  info: undefined,
  warning: "text-orange-600",
  critical: "text-destructive",
};

function ReportTotals({ preview }: { preview: EventReportPreview }) {
  const t = preview.totals;
  const pastille = (label: string, valeur: number, className?: string) => (
    <div key={label} className="min-w-24 rounded-md border px-3 py-2">
      <p className={cn("font-semibold text-lg tabular-nums", className)}>{valeur.toLocaleString("fr-FR")}</p>
      <p className="text-muted-foreground text-xs">{label}</p>
    </div>
  );
  return (
    <div className="flex flex-wrap gap-2">
      {pastille("Total", t.total, "text-primary")}
      {EVENT_SEVERITIES.map((s) => pastille(eventSeverityMeta[s].label, t.bySeverity[s], COULEUR_GRAVITE[s]))}
      {EVENT_FAMILIES.filter((f) => t.byFamily[f] > 0).map((f) => pastille(eventFamilyLabels[f], t.byFamily[f]))}
    </div>
  );
}

/** Boutons d'export : Excel et PDF (même rapport, même filtres). */
export function ReportExportButtons({ request }: { request: EventReportRequest | null }) {
  const exporter = useExportEventReport();
  const [enCours, setEnCours] = useState<EventReportFormat | null>(null);

  async function lancer(format: EventReportFormat) {
    if (!request) return;
    setEnCours(format);
    try {
      const fichier = await exporter.mutateAsync({ ...request, format });
      if (fichier.total > fichier.rows) {
        toast.warning(`Rapport ${EVENT_REPORT_FORMAT_LABELS[format]} téléchargé : ${fichier.fileName}`, {
          description: `Les ${fichier.rows.toLocaleString("fr-FR")} événements les plus récents sur ${fichier.total.toLocaleString("fr-FR")} (limite du format). Réduisez la période ou utilisez Excel pour tout exporter.`,
        });
      } else {
        toast.success(`Rapport ${EVENT_REPORT_FORMAT_LABELS[format]} téléchargé`, {
          description: `${fichier.fileName} · ${fichier.rows.toLocaleString("fr-FR")} événements`,
        });
      }
    } catch (error) {
      toast.error("Export impossible", { description: getErrorMessage(error) });
    } finally {
      setEnCours(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={() => lancer("xlsx")} disabled={!request || enCours !== null}>
        {enCours === "xlsx" ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
        Exporter en Excel
      </Button>
      <Button type="button" variant="outline" onClick={() => lancer("pdf")} disabled={!request || enCours !== null}>
        {enCours === "pdf" ? <Loader2 className="animate-spin" /> : <FileText />}
        Exporter en PDF
      </Button>
    </div>
  );
}
