"use client";

import { useState } from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ArrowRightLeft,
  Bell,
  FolderPlus,
  MapPin,
  MessageSquare,
  Paperclip,
  Send,
  TriangleAlert,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAlerts } from "@/hooks/api/use-alerts";
import { useAddIncidentNote, useIncident, useIncidentTimeline } from "@/hooks/api/use-incidents";
import { getErrorMessage } from "@/lib/axios";
import { formatDateTime, formatRelative } from "@/lib/format";
import { alertStatusMeta, eventSeverityMeta } from "@/types/alert";
import {
  declarationNatureLabel,
  INCIDENT_NOTE_MAX_LENGTH,
  INCIDENT_TRANSITIONS,
  type Incident,
  type IncidentStatus,
  type IncidentTimelineEntry,
  type IncidentTimelineKind,
  incidentCategoryLabels,
  incidentSeverityMeta,
  incidentStatusMeta,
} from "@/types/incident";

import { IncidentStatusDialog } from "../../space_clients/_components/incident-status-dialog";
import { useOrganizationNames } from "./use-organization-names";

/** Fiche d'un dossier : résumé, actions de statut, alertes associées, suivi et notes. */
export function IncidentDetail({ id }: { id: string }) {
  const incident = useIncident(id);
  const [target, setTarget] = useState<IncidentStatus | null>(null);

  if (incident.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <RetourListe />
        <LoadingRows rows={8} />
      </div>
    );
  }
  if (incident.isError) {
    const introuvable = (incident.error as { response?: { status?: number } }).response?.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <RetourListe />
        {introuvable ? (
          <EmptyState
            icon={<TriangleAlert />}
            title="Dossier introuvable"
            description="Cet incident n'existe pas ou n'est plus accessible."
          />
        ) : (
          <ErrorState error={incident.error} onRetry={() => incident.refetch()} />
        )}
      </div>
    );
  }

  const i = incident.data;
  const suivants = INCIDENT_TRANSITIONS[i.status];

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <RetourListe />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono">{i.reference}</span>
            <StatusBadge tone={incidentStatusMeta[i.status].tone}>{incidentStatusMeta[i.status].label}</StatusBadge>
            <StatusBadge tone={incidentSeverityMeta[i.severity].tone} dot={false}>
              {incidentSeverityMeta[i.severity].label}
            </StatusBadge>
          </span>
        }
        description={i.title}
        actions={
          suivants.length === 0 ? (
            <span className="text-muted-foreground text-sm">Dossier clos : plus aucune action.</span>
          ) : (
            suivants.map((s) => (
              <Button
                key={s}
                variant={s === "closed" ? "outline" : s === "resolved" ? "default" : "secondary"}
                onClick={() => setTarget(s)}
              >
                {i.status === "resolved" && s === "in_progress" ? "Rouvrir" : incidentStatusMeta[s].action}
              </Button>
            ))
          )
        }
      />

      <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 md:gap-6 xl:col-span-2">
          <Resume incident={i} />
          <AlertesAssociees incidentId={i.id} />
        </div>
        <Suivi incident={i} />
      </div>

      <IncidentStatusDialog incident={target ? i : null} target={target} onClose={() => setTarget(null)} />
    </div>
  );
}

function RetourListe() {
  return (
    <Button variant="ghost" size="sm" className="self-start" asChild>
      <Link href="/dashboard/incidents" prefetch={false}>
        <ArrowLeft data-icon="inline-start" />
        Tous les incidents
      </Link>
    </Button>
  );
}

function Resume({ incident: i }: { incident: Incident }) {
  const nomClient = useOrganizationNames();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Résumé</CardTitle>
        <CardDescription>Ouvert {formatRelative(i.openedAt)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-[7.5rem_1fr] gap-x-4 gap-y-3 text-sm sm:grid-cols-[9rem_1fr] sm:gap-x-6">
          <dt className="text-muted-foreground">Client</dt>
          <dd>
            <Link href={`/dashboard/space_clients/${i.organizationId}`} prefetch={false} className="hover:underline">
              {nomClient(i.organizationId) ?? "Voir l'espace client"}
            </Link>
          </dd>
          <dt className="text-muted-foreground">Véhicule</dt>
          <dd>
            {i.vehicle ? (
              <Link href={`/dashboard/vehicles/${i.vehicle.id}`} prefetch={false} className="font-mono hover:underline">
                {i.vehicle.registration}
              </Link>
            ) : (
              "—"
            )}
          </dd>
          <dt className="text-muted-foreground">Catégorie</dt>
          <dd>{incidentCategoryLabels[i.category]}</dd>
          {i.declaration ? (
            <>
              <dt className="text-muted-foreground">Constat du client</dt>
              <dd>{declarationNatureLabel(i.declaration.nature)}</dd>
              <dt className="text-muted-foreground">Déclarant</dt>
              <dd>
                {i.declaration.reporterName}
                <span className="text-muted-foreground"> · {i.declaration.reporterContact}</span>
              </dd>
            </>
          ) : null}
          <dt className="text-muted-foreground">Survenu le</dt>
          <dd>{formatDateTime(i.occurredAt)}</dd>
          <dt className="text-muted-foreground">Ouvert le</dt>
          <dd>
            {formatDateTime(i.openedAt)}
            <span className="text-muted-foreground">
              {i.openedBy ? ` · par ${i.openedBy.fullName}` : " · automatiquement"}
              {i.declaration ? " · pour le compte du client" : null}
            </span>
          </dd>
          <dt className="text-muted-foreground">Pris en charge</dt>
          <dd>{formatDateTime(i.acknowledgedAt)}</dd>
          <dt className="text-muted-foreground">Résolu le</dt>
          <dd>{formatDateTime(i.resolvedAt)}</dd>
          <dt className="text-muted-foreground">Clos le</dt>
          <dd>{formatDateTime(i.closedAt)}</dd>
        </dl>
        <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-3 text-sm">
          <span className="font-medium">Description</span>
          <p className="whitespace-pre-line text-muted-foreground">
            {i.description?.trim() ? i.description : "Aucune description."}
          </p>
        </div>
        {i.resolution ? (
          <div className="flex flex-col gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
            <span className="font-medium">Résolution</span>
            <p className="whitespace-pre-line text-muted-foreground">{i.resolution}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AlertesAssociees({ incidentId }: { incidentId: string }) {
  const alerts = useAlerts({ incidentId, perPage: 50 });
  const rows = alerts.data?.data ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Alertes associées</CardTitle>
        <CardDescription>
          Alertes rattachées automatiquement à ce dossier par la chaîne événement → alerte.
        </CardDescription>
        <CardAction>
          <StatusBadge tone="neutral" dot={false}>
            {alerts.data?.meta.total ?? "…"}
          </StatusBadge>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        {alerts.isPending ? (
          <LoadingRows rows={3} />
        ) : alerts.isError ? (
          <div className="px-4">
            <ErrorState error={alerts.error} onRetry={() => alerts.refetch()} />
          </div>
        ) : rows.length === 0 ? (
          <div className="px-4">
            <EmptyState
              icon={<Bell />}
              title="Aucune alerte"
              description="Ce dossier n'est rattaché à aucune alerte (dossier ouvert à la main)."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
              <TableHeader>
                <TableRow>
                  <TableHead>Événement</TableHead>
                  <TableHead>Gravité</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="hidden md:table-cell">Déclenchée</TableHead>
                  <TableHead className="hidden lg:table-cell">Lieu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="min-w-48 whitespace-normal">
                      <Link
                        href={`/dashboard/alerts?alert=${a.id}`}
                        prefetch={false}
                        className="font-medium hover:underline"
                      >
                        {a.label}
                      </Link>
                      {a.occurrences > 1 ? (
                        <span className="text-muted-foreground text-xs"> · {a.occurrences} fois</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={eventSeverityMeta[a.severity].tone} dot={false}>
                        {eventSeverityMeta[a.severity].label}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={alertStatusMeta[a.status].tone}>{alertStatusMeta[a.status].label}</StatusBadge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground text-xs md:table-cell">
                      {formatDateTime(a.triggeredAt)}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {a.location ? (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${a.location.lat}&mlon=${a.location.lng}#map=16/${a.location.lat}/${a.location.lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary text-xs hover:underline"
                        >
                          <MapPin className="size-3.5" />
                          Carte
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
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

const ICONES: Record<IncidentTimelineKind, typeof MessageSquare> = {
  comment: MessageSquare,
  status_change: ArrowRightLeft,
  assignment: UserPlus,
  attachment: Paperclip,
  system: FolderPlus,
};

const LIBELLES: Record<IncidentTimelineKind, string> = {
  comment: "Note",
  status_change: "Statut",
  assignment: "Affectation",
  attachment: "Pièce jointe",
  system: "Système",
};

function Suivi({ incident }: { incident: Incident }) {
  const timeline = useIncidentTimeline(incident.id);
  const addNote = useAddIncidentNote();
  const [note, setNote] = useState("");
  const clos = incident.status === "closed";
  const lignes = [...(timeline.data ?? [])].reverse(); // la plus récente en haut

  function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const content = note.trim();
    if (content.length < 2) return;
    addNote.mutate(
      { id: incident.id, content },
      {
        onSuccess: () => {
          setNote("");
          toast.success("Note ajoutée au suivi");
        },
        onError: (error) => toast.error("Note refusée", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Card className="self-start">
      <CardHeader>
        <CardTitle>Suivi du dossier</CardTitle>
        <CardDescription>Ouverture, changements de statut et notes de l’équipe SISBM.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <form onSubmit={envoyer} className="flex flex-col gap-2">
          <Field className="gap-1.5" data-disabled={clos}>
            <Textarea
              aria-label="Nouvelle note de suivi"
              rows={3}
              maxLength={INCIDENT_NOTE_MAX_LENGTH}
              disabled={clos || addNote.isPending}
              placeholder={
                clos ? "Dossier clos : il ne reçoit plus de note." : "Appel au client, constat, intervention…"
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {clos ? null : (
              <FieldDescription className="text-xs">
                {note.length}/{INCIDENT_NOTE_MAX_LENGTH} caractères
              </FieldDescription>
            )}
          </Field>
          <Button
            type="submit"
            size="sm"
            className="self-end"
            disabled={clos || note.trim().length < 2 || addNote.isPending}
          >
            <Send data-icon="inline-start" />
            Ajouter la note
          </Button>
        </form>

        {timeline.isPending ? (
          <LoadingRows rows={4} />
        ) : timeline.isError ? (
          <ErrorState error={timeline.error} onRetry={() => timeline.refetch()} />
        ) : lignes.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aucune entrée dans le suivi.</p>
        ) : (
          <ol className="relative flex flex-col gap-4 border-l pl-5">
            {lignes.map((e) => (
              <LigneSuivi key={e.id} entry={e} />
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function LigneSuivi({ entry: e }: { entry: IncidentTimelineEntry }) {
  const Icone = ICONES[e.kind];
  return (
    <li className="relative flex flex-col gap-1">
      <span className="-left-[33px] absolute top-0 flex size-6 items-center justify-center rounded-full border bg-background text-muted-foreground">
        <Icone className="size-3.5" />
      </span>
      <div className="flex flex-wrap items-center gap-x-2 text-xs">
        <span className="font-medium">{e.author?.fullName ?? "Système"}</span>
        <span className="text-muted-foreground">· {LIBELLES[e.kind]}</span>
        <span className="text-muted-foreground" title={formatDateTime(e.createdAt)}>
          · {formatRelative(e.createdAt)}
        </span>
      </div>
      {e.content ? (
        <p
          className={
            e.kind === "comment"
              ? "whitespace-pre-line rounded-md border bg-muted/40 px-3 py-2 text-sm"
              : "whitespace-pre-line text-muted-foreground text-sm"
          }
        >
          {e.content}
        </p>
      ) : null}
    </li>
  );
}
