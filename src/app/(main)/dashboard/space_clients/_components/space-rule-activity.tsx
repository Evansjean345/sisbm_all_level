"use client";

import Link from "next/link";

import { ArrowRight, Power, Workflow } from "lucide-react";

import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRuleExecutions } from "@/hooks/api/use-client-rules";
import { formatRelative } from "@/lib/format";
import { type RuleExecution, ruleCutStatusMeta, ruleExecutionStatusMeta } from "@/types/client-rules";

import { spaceHref } from "./space-tabs";

/**
 * Dernières actions du moteur de règles de ce client (migration 042) : les
 * règles configurées dans l'espace s'appliquent aux événements de ses
 * véhicules — notifications à ses utilisateurs, coupure moteur à l'arrêt.
 */
export function SpaceRuleActivity({ organizationId }: { organizationId: string }) {
  const query = useRuleExecutions({ organizationId, perPage: 5 });
  const rows = query.data?.data ?? [];
  const enAttente = query.data?.meta.counts.running ?? 0;
  const tous = `${spaceHref(organizationId, "regles")}?onglet=declenchements`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Workflow className="size-4 text-muted-foreground" />
          Règles déclenchées
          {enAttente > 0 ? (
            <StatusBadge tone="warning">
              {enAttente} coupure{enAttente > 1 ? "s" : ""} en attente
            </StatusBadge>
          ) : null}
        </CardTitle>
        <CardDescription>
          Les règles de cet espace s'appliquent en temps réel aux véhicules du client : notifications à ses
          utilisateurs, coupure moteur une fois le véhicule à l'arrêt.
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" asChild>
            <Link href={tous} prefetch={false}>
              Tout voir
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ActivityList organizationId={organizationId} pending={query.isPending} rows={rows} />
      </CardContent>
    </Card>
  );
}

function ActivityList({
  organizationId,
  pending,
  rows,
}: {
  organizationId: string;
  pending: boolean;
  rows: RuleExecution[];
}) {
  if (pending) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Aucune règle déclenchée pour l'instant.{" "}
        <Link href={spaceHref(organizationId, "regles")} prefetch={false} className="underline">
          Configurer les règles
        </Link>
      </p>
    );
  }
  return (
    <ul className="flex flex-col divide-y">
      {rows.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-sm">
              {e.rule.name}
              {e.vehicle ? <span className="text-muted-foreground"> · {e.vehicle.registration}</span> : null}
            </span>
            <span className="truncate text-muted-foreground text-xs">
              {formatRelative(e.startedAt)} · {e.context.eventLabel}
              {e.context.detail ? ` (${e.context.detail})` : ""}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {e.cut ? (
              <StatusBadge tone={ruleCutStatusMeta[e.cut.status].tone}>
                <Power className="size-3" />
                {ruleCutStatusMeta[e.cut.status].label}
              </StatusBadge>
            ) : null}
            <StatusBadge tone={ruleExecutionStatusMeta[e.status]?.tone ?? "neutral"}>
              {ruleExecutionStatusMeta[e.status]?.label ?? e.status}
            </StatusBadge>
          </div>
        </li>
      ))}
    </ul>
  );
}
