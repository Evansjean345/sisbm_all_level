"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Ban, Bell, Mail, MessageSquareText, Power, RefreshCw, Smartphone } from "lucide-react";
import { toast } from "sonner";

import { eventTypeLabels } from "@/components/alerting-labels";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCancelRuleCut, useRuleExecutions } from "@/hooks/api/use-client-rules";
import { getErrorMessage } from "@/lib/axios";
import { formatDateTime, formatRelative } from "@/lib/format";
import {
  RULE_EXECUTION_STATUSES,
  type Rule,
  type RuleExecution,
  type RuleExecutionStatus,
  ruleCutStatusMeta,
  ruleExecutionStatusMeta,
} from "@/types/client-rules";

const ALL = "all";

const CHANNEL_ICONS = { push: Smartphone, sms: MessageSquareText, email: Mail } as const;
const CHANNEL_LABELS: Record<string, string> = { push: "Push", sms: "SMS", email: "E-mail" };

/** Envois journalisés d'un canal : réussis / en échec. */
function canalResume(e: RuleExecution, channel: string) {
  const lignes = e.notifications.filter((n) => n.channel === channel);
  const ok = lignes.filter((n) => n.status !== "failed").reduce((a, n) => a + n.count, 0);
  const ko = lignes.filter((n) => n.status === "failed").reduce((a, n) => a + n.count, 0);
  return { ok, ko };
}

/**
 * Déclenchements des règles (migration 042) : ce que chaque règle a fait —
 * notifications envoyées aux utilisateurs du client, coupure moteur (attend
 * l'arrêt du véhicule, envoyée, refusée…). Une coupure encore en attente peut
 * être annulée. Rafraîchi toutes les 30 s.
 */
export function RuleExecutions({
  organizationId,
  rules,
  ruleId,
  onRuleChange,
  showOrganization,
}: {
  organizationId?: string;
  rules: Rule[];
  ruleId: string | undefined;
  onRuleChange: (ruleId: string | undefined) => void;
  showOrganization: boolean;
}) {
  const [status, setStatus] = useState<RuleExecutionStatus | typeof ALL>(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [annuler, setAnnuler] = useState<RuleExecution | null>(null);
  const cancel = useCancelRuleCut();

  const query = useRuleExecutions({
    organizationId,
    ruleId,
    status: status === ALL ? undefined : status,
    from: from || undefined,
    to: to || undefined,
    page,
    perPage,
  });
  const rows = query.data?.data ?? [];
  const meta = query.data?.meta;
  const total = meta ? Object.values(meta.counts).reduce((a, b) => a + b, 0) : undefined;

  const filtrer =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  const onglets: Array<{ value: RuleExecutionStatus | typeof ALL; label: string; n: number | undefined }> = [
    { value: ALL, label: "Tous", n: total },
    ...RULE_EXECUTION_STATUSES.map((s) => ({
      value: s,
      label: ruleExecutionStatusMeta[s].label,
      n: meta?.counts[s],
    })),
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Déclenchements</CardTitle>
        <CardDescription>
          Chaque fois qu'une règle active se vérifie : notifications envoyées aux utilisateurs du client et coupure
          moteur, envoyée seulement une fois le véhicule à l'arrêt.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div role="tablist" className="flex flex-wrap gap-1 self-start rounded-lg bg-muted-foreground/10 p-1">
            {onglets.map((o) => (
              <button
                key={o.value}
                type="button"
                role="tab"
                aria-selected={status === o.value}
                onClick={() => filtrer(setStatus)(o.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium text-sm transition-colors",
                  status === o.value
                    ? "bg-background text-foreground shadow-xs"
                    : "text-foreground/80 hover:bg-background/60",
                )}
              >
                {o.label}
                <span className="text-muted-foreground tabular-nums">{o.n ?? "…"}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={ruleId ?? ALL} onValueChange={(v) => filtrer(onRuleChange)(v === ALL ? undefined : v)}>
              <SelectTrigger size="sm" className="max-w-64">
                <span className="text-muted-foreground">Règle :</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end" className="max-h-80">
                <SelectGroup>
                  <SelectItem value={ALL}>Toutes</SelectItem>
                  {rules.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1.5 text-sm">
              <span className="text-muted-foreground">Du</span>
              <Input
                type="date"
                className="h-8 w-36"
                value={from}
                max={to || undefined}
                onChange={(e) => filtrer(setFrom)(e.target.value)}
                aria-label="Depuis le"
              />
              <span className="text-muted-foreground">au</span>
              <Input
                type="date"
                className="h-8 w-36"
                value={to}
                min={from || undefined}
                onChange={(e) => filtrer(setTo)(e.target.value)}
                aria-label="Jusqu'au"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
              <RefreshCw className={query.isFetching ? "animate-spin" : undefined} /> Actualiser
            </Button>
          </div>
        </div>

        <ExecutionsBody
          state={etat(query.isError, query.isPending, rows.length)}
          error={query.error}
          onRetry={() => query.refetch()}
        >
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Référence</TableHead>
                  <TableHead>Règle</TableHead>
                  <TableHead>Véhicule</TableHead>
                  <TableHead>Événement</TableHead>
                  <TableHead>Notifications</TableHead>
                  <TableHead>Coupure moteur</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="whitespace-nowrap text-xs tabular-nums">
                      <span className="block">{formatDateTime(e.startedAt)}</span>
                      <span className="text-muted-foreground">{formatRelative(e.startedAt)}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{e.reference ?? "—"}</TableCell>
                    <TableCell className="min-w-44">
                      <span className="block font-medium">{e.rule.name}</span>
                      <span className="text-muted-foreground text-xs">
                        {eventTypeLabels[e.rule.trigger] ?? e.rule.trigger}
                        {showOrganization ? ` · ${e.organization.name}` : ""}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {e.vehicle ? (
                        <Link
                          href={`/dashboard/fleet?vehicle=${e.vehicle.id}`}
                          className="font-medium hover:underline"
                          prefetch={false}
                        >
                          {e.vehicle.registration}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="max-w-64 whitespace-normal">
                      <span className="block text-sm">{e.context.eventLabel}</span>
                      {e.context.detail ? (
                        <span className="text-muted-foreground text-xs">{e.context.detail}</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Notifications execution={e} />
                    </TableCell>
                    <TableCell>
                      <Coupure execution={e} onCancel={() => setAnnuler(e)} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={ruleExecutionStatusMeta[e.status]?.tone ?? "neutral"}>
                        {ruleExecutionStatusMeta[e.status]?.label ?? e.status}
                      </StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ExecutionsBody>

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
          onPageChange={setPage}
          onPerPageChange={(n) => {
            setPerPage(n);
            setPage(1);
          }}
          label="déclenchements"
        />
      </CardContent>

      <ConfirmDialog
        open={annuler !== null}
        onOpenChange={(open) => !open && setAnnuler(null)}
        title="Annuler la coupure moteur ?"
        description={
          annuler
            ? `La coupure demandée par la règle « ${annuler.rule.name} » pour ${annuler.vehicle?.registration ?? "ce véhicule"} ne sera pas envoyée, même à l'arrêt.`
            : undefined
        }
        confirmLabel="Annuler la coupure"
        destructive
        loading={cancel.isPending}
        onConfirm={() => {
          const id = annuler?.cut?.id;
          if (!id) return;
          cancel.mutate(id, {
            onSuccess: () => {
              toast.success("Coupure annulée");
              setAnnuler(null);
            },
            onError: (error) => toast.error("Annulation impossible", { description: getErrorMessage(error) }),
          });
        }}
      />
    </Card>
  );
}

function etat(isError: boolean, isPending: boolean, n: number): "error" | "loading" | "empty" | "ready" {
  if (isError) return "error";
  if (isPending) return "loading";
  return n === 0 ? "empty" : "ready";
}

function ExecutionsBody({
  state,
  error,
  onRetry,
  children,
}: {
  state: "error" | "loading" | "empty" | "ready";
  error: unknown;
  onRetry: () => void;
  children: React.ReactNode;
}) {
  if (state === "error") return <ErrorState error={error} onRetry={onRetry} />;
  if (state === "loading") return <LoadingRows rows={5} />;
  if (state === "empty") {
    return (
      <EmptyState
        icon={<Bell />}
        title="Aucun déclenchement"
        description="Les règles actives n'ont encore rien déclenché sur cette période."
      />
    );
  }
  return children;
}

/** Envois par canal (réussis, en échec) ; « en file » tant que l'outbox n'a pas envoyé. */
function Notifications({ execution: e }: { execution: RuleExecution }) {
  const action = e.actions.find((a) => a.type === "notify");
  if (action?.type !== "notify") return <span className="text-muted-foreground text-xs">—</span>;
  if (action.status === "queued") return <span className="text-muted-foreground text-xs">En cours d'envoi…</span>;
  if (action.status === "skipped") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="text-muted-foreground text-xs underline decoration-dotted">Aucun destinataire</span>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">{action.note ?? "Aucun destinataire joignable."}</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {action.channels.map((c) => {
        const Icone = CHANNEL_ICONS[c as keyof typeof CHANNEL_ICONS] ?? Bell;
        const { ok, ko } = canalResume(e, c);
        return (
          <span
            key={c}
            title={`${CHANNEL_LABELS[c] ?? c} : ${ok} envoyé(s)${ko ? `, ${ko} en échec` : ""}`}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs tabular-nums",
              ko > 0 && ok === 0 && "border-destructive/40 text-destructive",
            )}
          >
            <Icone className="size-3" />
            {ok}
            {ko > 0 ? <span className="text-destructive">/{ko}</span> : null}
          </span>
        );
      })}
    </div>
  );
}

/** État de la coupure ; une coupure qui attend l'arrêt peut être annulée. */
function Coupure({ execution: e, onCancel }: { execution: RuleExecution; onCancel: () => void }) {
  const cut = e.cut;
  const demandee = e.actions.some((a) => a.type === "cut");
  if (!demandee) return <span className="text-muted-foreground text-xs">—</span>;
  if (!cut) {
    const action = e.actions.find((a) => a.type === "cut");
    const note = action && action.type === "cut" ? action.note : null;
    return <span className="text-muted-foreground text-xs">{note ?? "—"}</span>;
  }
  const meta = ruleCutStatusMeta[cut.status];
  const precision =
    cut.status === "waiting"
      ? `${cut.attempts} essai(s) · abandon ${formatRelative(cut.expiresAt)}${cut.lastErrorMessage ? ` — ${cut.lastErrorMessage}` : ""}`
      : (cut.note ??
        cut.lastErrorMessage ??
        (cut.commandStatus === "acknowledged" ? "Confirmée par le boîtier" : null));
  return (
    <div className="flex items-center gap-1.5">
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center gap-1">
            <Power className="size-3.5 text-muted-foreground" />
            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
          </span>
        </TooltipTrigger>
        {precision ? <TooltipContent className="max-w-72">{precision}</TooltipContent> : null}
      </Tooltip>
      {cut.status === "waiting" ? (
        <Button variant="ghost" size="icon-sm" aria-label="Annuler la coupure" onClick={onCancel}>
          <Ban />
        </Button>
      ) : null}
    </div>
  );
}
