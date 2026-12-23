"use client";

import { useState } from "react";

import Link from "next/link";

import { cn } from "cn";
import { RefreshCw, Search } from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { PaginationBar } from "@/components/pagination-bar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { useSmsHistory } from "@/hooks/api/use-notifications";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { fetchAllPages } from "@/lib/export/table-export";
import { formatDateTime, formatNumber } from "@/lib/format";
import { notificationService } from "@/services/notification.service";
import {
  EMAIL_STATUSES,
  type EmailStatus,
  emailStatusMeta,
  type SmsHistoryEntry,
  smsTemplateLabels,
} from "@/types/notification";

const ALL = "all";

const libelleModele = (code: string | null) => (code ? (smsTemplateLabels[code] ?? code) : "—");

/**
 * SMS envoyés — GET /admin/sms (table `notifications`, canal `sms`) : codes de
 * réinitialisation, comptes créés, mots de passe modifiés, alertes, tests.
 * Filtres côté serveur ; un clic sur une ligne ouvre le détail du SMS.
 */
export function SmsHistory() {
  const [status, setStatus] = useState<EmailStatus | typeof ALL>(ALL);
  const [templateCode, setTemplateCode] = useState<string>(ALL);
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [detail, setDetail] = useState<SmsHistoryEntry | null>(null);
  const recherche = useDebouncedValue(search.trim(), 300);

  const history = useSmsHistory({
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
          <ExportMenu<SmsHistoryEntry>
            title="Historique des SMS"
            filename="sms"
            disabled={rows.length === 0}
            filters={[
              status === ALL ? "" : `Statut : ${emailStatusMeta[status]?.label ?? status}`,
              templateCode === ALL ? "" : `Type : ${libelleModele(templateCode)}`,
              from || to ? `Période : ${from || "…"} → ${to || "…"}` : "",
              recherche ? `Recherche : « ${recherche} »` : "",
            ]}
            getRows={() =>
              fetchAllPages((p, n) =>
                notificationService.smsHistory({
                  status: status === ALL ? undefined : status,
                  templateCode: templateCode === ALL ? undefined : templateCode,
                  organizationId,
                  search: recherche || undefined,
                  from: from || undefined,
                  to: to || undefined,
                  page: p,
                  perPage: n,
                }),
              )
            }
            columns={[
              { header: "Date", value: (x) => x.sentAt ?? x.failedAt ?? x.queuedAt, format: "datetime", width: 18 },
              { header: "Destinataire", value: (x) => x.recipientAddress, width: 16 },
              { header: "Compte", value: (x) => x.recipientUser?.fullName ?? "", width: 20 },
              { header: "Client", value: (x) => x.organization?.name ?? "", width: 22 },
              { header: "Type", value: (x) => libelleModele(x.templateCode), width: 22 },
              { header: "Message", value: (x) => x.body ?? "", width: 50 },
              { header: "Segments", value: (x) => x.segments, width: 9 },
              { header: "Statut", value: (x) => emailStatusMeta[x.status]?.label ?? x.status, width: 12 },
              { header: "Identifiant Twilio", value: (x) => x.providerMessageId ?? "", width: 24 },
              { header: "Erreur", value: (x) => x.errorMessage ?? "", width: 30 },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-8 w-full sm:w-64">
          <InputGroupAddon align="inline-start">
            <Search className="size-3.5" />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Numéro, message ou destinataire…"
            aria-label="Rechercher un SMS"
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
              {Object.entries(smsTemplateLabels).map(([code, label]) => (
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

      <HistoryBody
        state={etatListe(history.isError, history.isPending, rows.length)}
        error={history.error}
        onRetry={() => history.refetch()}
      >
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Destinataire</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="text-right">Segments</TableHead>
                <TableHead>Statut</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((s) => (
                <TableRow key={s.id} className="cursor-pointer" onClick={() => setDetail(s)}>
                  <TableCell className="whitespace-nowrap text-muted-foreground text-xs tabular-nums">
                    {formatDateTime(s.sentAt ?? s.failedAt ?? s.queuedAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-mono text-sm">{s.recipientAddress}</span>
                      {s.recipientUser ? (
                        <span className="text-muted-foreground text-xs">{s.recipientUser.fullName}</span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-96">
                    <span className="line-clamp-2 whitespace-normal text-sm">{s.body ?? "—"}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{libelleModele(s.templateCode)}</TableCell>
                  <TableCell className="text-sm">{s.organization?.name ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.segments}</TableCell>
                  <TableCell>
                    <StatusBadge tone={emailStatusMeta[s.status]?.tone ?? "neutral"}>
                      {emailStatusMeta[s.status]?.label ?? s.status}
                    </StatusBadge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </HistoryBody>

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
        label="SMS"
      />

      <SmsDetailDialog sms={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

function etatListe(isError: boolean, isPending: boolean, n: number): "error" | "loading" | "empty" | "ready" {
  if (isError) return "error";
  if (isPending) return "loading";
  return n === 0 ? "empty" : "ready";
}

function HistoryBody({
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
  if (state === "loading") return <LoadingRows rows={6} />;
  if (state === "empty") return <EmptyState title="Aucun SMS" description="Aucun SMS ne correspond à ces filtres." />;
  return children;
}

/** Détail d'un SMS : texte complet, acheminement Twilio, erreur éventuelle. */
function SmsDetailDialog({ sms, onClose }: { sms: SmsHistoryEntry | null; onClose: () => void }) {
  return (
    <Dialog open={sms !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        {sms ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                SMS à <span className="font-mono">{sms.recipientAddress}</span>
                <StatusBadge tone={emailStatusMeta[sms.status]?.tone ?? "neutral"}>
                  {emailStatusMeta[sms.status]?.label ?? sms.status}
                </StatusBadge>
              </DialogTitle>
              <DialogDescription>
                {libelleModele(sms.templateCode)}
                {sms.organization ? ` · ${sms.organization.name}` : ""}
                {sms.recipientUser ? ` · ${sms.recipientUser.fullName}` : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="whitespace-pre-line rounded-lg border bg-muted/40 p-3 text-sm">{sms.body ?? "—"}</div>
            {sms.errorMessage ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive text-sm">
                {sms.errorMessage}
              </p>
            ) : null}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <Ligne label="Mis en file" value={formatDateTime(sms.queuedAt)} />
              <Ligne label="Envoyé" value={sms.sentAt ? formatDateTime(sms.sentAt) : "—"} />
              <Ligne label="Remis" value={sms.deliveredAt ? formatDateTime(sms.deliveredAt) : "—"} />
              <Ligne label="Échec" value={sms.failedAt ? formatDateTime(sms.failedAt) : "—"} />
              <Ligne label="Segments" value={formatNumber(sms.segments)} />
              <Ligne label="Tentatives" value={formatNumber(sms.attempts)} />
              <Ligne label="Passerelle" value={sms.provider ?? "—"} />
              <Ligne
                label="Coût"
                value={sms.costAmount !== null ? `${sms.costAmount} ${sms.currency ?? ""}`.trim() : "—"}
              />
              <div className="col-span-2 flex flex-col gap-0.5">
                <dt className="text-muted-foreground text-xs">Identifiant Twilio</dt>
                <dd className="break-all font-mono text-xs">{sms.providerMessageId ?? "—"}</dd>
              </div>
            </dl>
            {sms.alertId || sms.incidentId ? (
              <div className="flex flex-wrap gap-2">
                {sms.alertId ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/dashboard/alerts?alert=${sms.alertId}`}>Voir l'alerte</Link>
                  </Button>
                ) : null}
                {sms.incidentId ? (
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/dashboard/incidents/${sms.incidentId}`}>Voir l'incident</Link>
                  </Button>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Ligne({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
