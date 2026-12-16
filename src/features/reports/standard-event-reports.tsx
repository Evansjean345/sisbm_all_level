"use client";

import { useMemo, useState } from "react";

import { cn } from "cn";
import { Check, Cog, Gauge, LayoutList, Server, Shield, Siren, Wrench } from "lucide-react";

import { ErrorState, LoadingRows } from "@/components/query-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { useEventReportOptions } from "@/hooks/api/use-event-reports";
import { isPlatformScope } from "@/lib/axios";
import type { EventReportRequest, StandardEventReportKey } from "@/types/event-report";

import {
  defaultReportPeriod,
  ReportExportButtons,
  ReportPeriodField,
  ReportPreview,
  reportPeriodProblem,
} from "./report-shared";

const ICONES: Record<StandardEventReportKey, typeof LayoutList> = {
  all: LayoutList,
  security: Shield,
  driving: Gauge,
  engine: Cog,
  technical: Wrench,
  system: Server,
  critical: Siren,
};

/**
 * Rapports STANDARDS : un modèle prédéfini (tous les événements, une famille,
 * les critiques), une période, et pour le SuperAdmin un client (ou tous).
 * Colonnes fixes ; export Excel ou PDF.
 *
 * `organizationId` fixé (espace d'un client) : le choix du client disparaît.
 */
export function StandardEventReports({ organizationId: fixe }: { organizationId?: string }) {
  const options = useEventReportOptions();
  const [template, setTemplate] = useState<StandardEventReportKey>("all");
  const [period, setPeriod] = useState(defaultReportPeriod);
  const [organizationId, setOrganizationId] = useState<string | undefined>(undefined);
  const choixClient = !fixe && isPlatformScope();

  const problem = options.data ? reportPeriodProblem(period, options.data.maxDays) : null;
  const request = useMemo<EventReportRequest | null>(() => {
    if (!options.data || problem) return null;
    return { kind: "standard", template, from: period.from, to: period.to, organizationId: fixe ?? organizationId };
  }, [options.data, problem, template, period, fixe, organizationId]);

  if (options.isError) return <ErrorState error={options.error} onRetry={() => options.refetch()} />;
  if (!options.data) return <LoadingRows rows={4} />;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>1. Modèle de rapport</CardTitle>
          <CardDescription>Choisissez le rapport prédéfini à exporter.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {options.data.templates.map((t) => {
              const Icone = ICONES[t.key];
              const actif = t.key === template;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={actif}
                  onClick={() => setTemplate(t.key)}
                  className={cn(
                    "relative flex flex-col gap-1.5 rounded-lg border p-4 text-left transition-colors hover:bg-muted/60",
                    actif && "border-primary bg-primary/5 ring-1 ring-primary",
                  )}
                >
                  <span className="flex items-center gap-2 font-medium">
                    <Icone className={cn("size-4", t.key === "critical" ? "text-destructive" : "text-primary")} />
                    {t.label}
                  </span>
                  <span className="text-muted-foreground text-xs leading-snug">{t.description}</span>
                  {actif ? <Check className="absolute top-3 right-3 size-4 text-primary" /> : null}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Période{choixClient ? " et client" : ""}</CardTitle>
          <CardDescription>Bornes incluses, {options.data.maxDays} jours au plus (heure d'Abidjan).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ReportPeriodField value={period} onChange={setPeriod} problem={problem} />
          {choixClient ? (
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-sm">Client</span>
              <OrganizationFilter value={organizationId} onChange={setOrganizationId} className="w-full sm:w-80" />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ReportPreview request={request} />

      <div className="flex justify-end">
        <ReportExportButtons request={request} />
      </div>
    </div>
  );
}
