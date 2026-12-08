"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { Download, Paperclip, RefreshCw, Search } from "lucide-react";

import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { useEmailHistory } from "@/hooks/api/use-notifications";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { downloadCsv, formatDateTime } from "@/lib/format";
import { EMAIL_STATUSES, type EmailStatus, emailStatusMeta, emailTemplateLabels } from "@/types/notification";

const ALL = "all";

/**
 * Historique des e-mails — GET /admin/emails : envois du tableau de bord,
 * codes de réinitialisation, incidents, alertes, rappels d'échéance.
 */
export function EmailHistory() {
  const [status, setStatus] = useState<EmailStatus | typeof ALL>(ALL);
  const [templateCode, setTemplateCode] = useState<string>(ALL);
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const recherche = useDebouncedValue(search.trim(), 300);

  const history = useEmailHistory({
    status: status === ALL ? undefined : status,
    templateCode: templateCode === ALL ? undefined : templateCode,
    organizationId,
    search: recherche || undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    perPage,
  });
  const rows = history.data?.data ?? [];
  const meta = history.data?.meta;
  const counts = meta?.counts;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;

  const filtrer =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };

  function exporter() {
    downloadCsv(
      `emails-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((e) => ({
        date: formatDateTime(e.queuedAt),
        client: e.organization?.name ?? "",
        destinataire: e.recipientAddress,
        objet: e.subject ?? "",
        modele: e.templateCode ? (emailTemplateLabels[e.templateCode] ?? e.templateCode) : "",
        statut: emailStatusMeta[e.status]?.label ?? e.status,
        expediteur: e.sender ?? "",
        pieces_jointes: e.attachments.join(" | "),
        erreur: e.errorMessage ?? "",
      })),
    );
  }

  const onglets: Array<{ value: EmailStatus | typeof ALL; label: string; n: number | undefined }> = [
    { value: ALL, label: "Tous", n: total },
    ...EMAIL_STATUSES.filter((s) => s !== "cancelled" || (counts?.cancelled ?? 0) > 0).map((s) => ({
      value: s,
      label: emailStatusMeta[s].label,
      n: counts?.[s],
    })),
  ];

  return (
    <div className="flex flex-col gap-4">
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
          <Button variant="outline" size="sm" onClick={() => history.refetch()} disabled={history.isFetching}>
            <RefreshCw className={history.isFetching ? "animate-spin" : undefined} /> Actualiser
          </Button>
          <Button variant="outline" size="sm" onClick={exporter} disabled={rows.length === 0}>
            <Download /> Exporter
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-8 w-full sm:w-64">
          <InputGroupAddon align="inline-start">
            <Search className="size-3.5" />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Destinataire ou objet…"
            aria-label="Rechercher un e-mail"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </InputGroup>
        <OrganizationFilter value={organizationId} onChange={filtrer(setOrganizationId)} />
        <Select value={templateCode} onValueChange={filtrer(setTemplateCode)}>
          <SelectTrigger size="sm">
            <span className="text-muted-foreground">Type :</span>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectGroup>
              <SelectItem value={ALL}>Tous</SelectItem>
              {Object.entries(emailTemplateLabels).map(([code, label]) => (
                <SelectItem key={code} value={code}>
                  {label}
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
      </div>

      {history.isError ? (
        <ErrorState error={history.error} onRetry={() => history.refetch()} />
      ) : history.isPending ? (
        <LoadingRows rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState title="Aucun e-mail" description="Aucun envoi ne correspond à ces filtres." />
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Destinataire</TableHead>
                <TableHead>Objet</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground text-xs tabular-nums">
                    {formatDateTime(e.sentAt ?? e.failedAt ?? e.queuedAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm">{e.recipientAddress}</span>
                      {e.recipientUser ? (
                        <span className="text-muted-foreground text-xs">{e.recipientUser.fullName}</span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-80">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate">{e.subject ?? "—"}</span>
                      {e.attachments.length > 0 ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>{e.attachments.join(", ")}</TooltipContent>
                        </Tooltip>
                      ) : null}
                    </div>
                    {e.sender ? <span className="text-muted-foreground text-xs">De {e.sender}</span> : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {e.templateCode ? (emailTemplateLabels[e.templateCode] ?? e.templateCode) : "—"}
                    {e.incidentId ? (
                      <Link
                        href={`/dashboard/incidents/${e.incidentId}`}
                        className="block text-primary text-xs hover:underline"
                      >
                        Voir l'incident
                      </Link>
                    ) : null}
                    {e.alertId ? (
                      <Link
                        href={`/dashboard/alerts?alert=${e.alertId}`}
                        className="block text-primary text-xs hover:underline"
                      >
                        Voir l'alerte
                      </Link>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-sm">{e.organization?.name ?? "—"}</TableCell>
                  <TableCell>
                    {e.status === "failed" && e.errorMessage ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            <StatusBadge tone="danger">{emailStatusMeta.failed.label}</StatusBadge>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-80">{e.errorMessage}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <StatusBadge tone={emailStatusMeta[e.status]?.tone ?? "neutral"}>
                        {emailStatusMeta[e.status]?.label ?? e.status}
                      </StatusBadge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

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
        label="e-mails"
      />
    </div>
  );
}
