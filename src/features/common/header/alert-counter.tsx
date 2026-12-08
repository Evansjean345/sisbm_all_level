"use client";

import Link from "next/link";

import { cn } from "cn";
import { BellRingIcon, ChevronRight } from "lucide-react";

import { useAccess } from "@/components/providers/access-provider";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { useAlertCounter } from "@/hooks/api/use-alerts";
import { formatRelative } from "@/lib/format";
import { eventSeverityMeta } from "@/types/alert";

/**
 * Cloche de l'en-tête : nombre d'alertes NOUVELLES (pas encore prises en
 * compte), relu toutes les 30 secondes. Le panneau liste les plus récentes et
 * mène au centre des alertes.
 */
export function AlertCounter() {
  const access = useAccess();
  // Les alertes de toutes les organisations sont une route plateforme (`/admin/alerts`).
  const counter = useAlertCounter(access.isPlatform);
  const counts = counter.data?.meta.counts;
  const nouvelles = counts?.new ?? 0;
  const enCours = counts?.acknowledged ?? 0;
  const dernieres = counter.data?.data ?? [];
  const critique = dernieres.some((a) => a.severity === "critical");
  const libelle = nouvelles > 99 ? "99+" : String(nouvelles);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          className="relative"
          aria-label={nouvelles > 0 ? `${nouvelles} nouvelle(s) alerte(s)` : "Alertes"}
        >
          <BellRingIcon />
          {nouvelles > 0 ? (
            <span
              className={cn(
                "absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-background px-1 font-semibold text-[10px] text-white tabular-nums leading-none",
                critique ? "bg-destructive" : "bg-orange-500",
              )}
            >
              {libelle}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex flex-col">
            <span className="font-medium text-sm">Alertes</span>
            <span className="text-muted-foreground text-xs">
              {nouvelles} nouvelle(s) · {enCours} prise(s) en compte
            </span>
          </div>
          {counter.isFetching ? <span className="text-muted-foreground text-xs">…</span> : null}
        </div>
        <Separator />
        {dernieres.length === 0 ? (
          <p className="px-4 py-6 text-center text-muted-foreground text-sm">Aucune nouvelle alerte.</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto">
            {dernieres.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/dashboard/alerts?alert=${a.id}`}
                  className="flex flex-col gap-1 px-4 py-2.5 hover:bg-muted/60"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-sm">{a.label}</span>
                    <StatusBadge tone={eventSeverityMeta[a.severity].tone} dot={false}>
                      {eventSeverityMeta[a.severity].label}
                    </StatusBadge>
                  </span>
                  <span className="truncate text-muted-foreground text-xs">
                    {a.organization?.name ?? "—"}
                    {a.vehicle ? ` · ${a.vehicle.registration}` : ""} ·{" "}
                    {formatRelative(a.lastOccurredAt ?? a.triggeredAt)}
                    {a.occurrences > 1 ? ` · ×${a.occurrences}` : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Separator />
        <Link
          href="/dashboard/alerts"
          className="flex items-center justify-between px-4 py-2.5 font-medium text-sm hover:bg-muted/60"
        >
          Centre des alertes
          <ChevronRight className="size-4" />
        </Link>
      </PopoverContent>
    </Popover>
  );
}
