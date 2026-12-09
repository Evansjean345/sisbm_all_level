"use client";

import { useState } from "react";

import Link from "next/link";

import {
  ArrowLeft,
  ArrowRightLeft,
  ClipboardCheck,
  FolderPlus,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Play,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { DetailList } from "@/components/detail-list";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { readQualification } from "@/features/incidents/qualification";
import { QualifyDialog } from "@/features/incidents/qualify-dialog";
import { useAlerts, useEvents } from "@/hooks/api/use-alerts";
import {
  useAddIncidentNote,
  useChangeIncidentStatus,
  useIncident,
  useIncidentTimeline,
} from "@/hooks/api/use-incidents";
import { getErrorMessage } from "@/lib/axios";
import { formatDateTime } from "@/lib/format";
import { alertStatusMeta, eventSeverityMeta } from "@/types/alert";
import {
  declarationNatureLabel,
  INCIDENT_NOTE_MAX_LENGTH,
  INCIDENT_RESOLUTION_MIN_LENGTH,
  INCIDENT_TRANSITIONS,
  type Incident,
  type IncidentStatus,
  type IncidentTimelineEntry,
  type IncidentTimelineKind,
  incidentCategoryLabels,
  incidentSeverityMeta,
  incidentSourceMeta,
  incidentStatusMeta,
} from "@/types/incident";

import { useOrganizationNames } from "./use-organization-names";

/**
 * Fiche d'un dossier (style de la maquette sisbm_interne, données de l'API) :
 * résumé, alertes et événements associés, suivi (notes), historique.
 * Les pièces jointes de la maquette ne sont pas reprises.
 */
export function IncidentDetail({ id }: { id: string }) {
  const incident = useIncident(id);
  const timeline = useIncidentTimeline(id);
  const nomClient = useOrganizationNames();
  const [target, setTarget] = useState<IncidentStatus | null>(null);

  if (incident.isPending) return <LoadingRows rows={8} />;
  if (incident.isError) {
    const introuvable = (incident.error as { response?: { status?: number } }).response?.status === 404;
    return (
      <div className="flex flex-col gap-4">
        <RetourListe />
        {introuvable ? (
          <EmptyState
            icon={<TriangleAlert />}
            title="Incident introuvable"
            description="Ce dossier n'existe pas ou n'est plus accessible."
          />
        ) : (
          <ErrorState error={incident.error} onRetry={() => incident.refetch()} />
        )}
      </div>
    );
  }

  const inc = incident.data;
  const client = nomClient(inc.organizationId) ?? "Client";
  const suivants = INCIDENT_TRANSITIONS[inc.status];
  const lignes = timeline.data ?? [];
  const notes = lignes.filter((e) => e.kind === "comment");
  const historique = lignes.filter((e) => e.kind !== "comment");
  // Action principale selon le statut ; les autres transitions vont dans « Autres actions ».
  const principale: IncidentStatus | null =
    inc.status === "open"
      ? "in_progress"
      : inc.status === "in_progress"
        ? "resolved"
        : inc.status === "resolved"
          ? "closed"
          : null;
  const autres = suivants.filter((s) => s !== principale);

  return (
    <div className="flex flex-col gap-4">
      <RetourListe />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-extrabold font-mono text-2xl tracking-tight">{inc.reference}</h1>
            <StatusBadge tone={incidentStatusMeta[inc.status].tone}>{incidentStatusMeta[inc.status].label}</StatusBadge>
            <StatusBadge tone={incidentSeverityMeta[inc.severity].tone}>
              Priorité {incidentSeverityMeta[inc.severity].label.toLowerCase()}
            </StatusBadge>
            <StatusBadge tone={incidentSourceMeta[inc.source].tone}>{incidentSourceMeta[inc.source].short}</StatusBadge>
          </div>
          <p className="text-muted-foreground text-sm">
            {inc.title} · {incidentCategoryLabels[inc.category]} · {client}
            {inc.vehicle ? ` · ${inc.vehicle.registration}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {principale ? (
            <Button onClick={() => setTarget(principale)}>
              <ActionIcon from={inc.status} to={principale} />
              {libelleAction(inc.status, principale)}
            </Button>
          ) : null}
          {autres.length > 0 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <MoreHorizontal data-icon="inline-start" />
                  Autres actions
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Actions complémentaires</DropdownMenuLabel>
                {autres.map((s) => (
                  <DropdownMenuItem key={s} onClick={() => setTarget(s)}>
                    <ActionIcon from={inc.status} to={s} menu />
                    {libelleAction(inc.status, s)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      {inc.status === "closed" ? (
        <Alert>
          <Lock />
          <AlertTitle>Incident clôturé le {formatDateTime(inc.closedAt)}</AlertTitle>
          <AlertDescription>Il n'est plus modifiable et ne reçoit plus de note.</AlertDescription>
        </Alert>
      ) : null}

      <Tabs defaultValue="summary" className="gap-4">
        <div className="overflow-x-auto">
          <TabsList className="h-auto w-max min-w-full justify-start">
            <TabsTrigger value="summary">Résumé</TabsTrigger>
            <TabsTrigger value="activity">Suivi ({timeline.isPending ? "…" : notes.length})</TabsTrigger>
            <TabsTrigger value="records">Historique</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="summary" className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex flex-col gap-5">
              <DetailList
                items={[
                  {
                    label: "Client",
                    value: (
                      <Link
                        className="hover:underline"
                        href={`/dashboard/space_clients/${inc.organizationId}`}
                        prefetch={false}
                      >
                        {client}
                      </Link>
                    ),
                  },
                  {
                    label: "Véhicule",
                    value: inc.vehicle ? (
                      <Link
                        className="font-mono hover:underline"
                        href={`/dashboard/vehicles/${inc.vehicle.id}`}
                        prefetch={false}
                      >
                        {inc.vehicle.registration}
                      </Link>
                    ) : (
                      "—"
                    ),
                  },
                  { label: "Catégorie", value: incidentCategoryLabels[inc.category] },
                  { label: "Priorité", value: incidentSeverityMeta[inc.severity].label },
                  { label: "Source", value: incidentSourceMeta[inc.source].short },
                  ...(inc.declaration
                    ? [
                        {
                          label: "Nature déclarée par le client",
                          value: declarationNatureLabel(inc.declaration.nature),
                        },
                        { label: "Déclarant", value: inc.declaration.reporterName },
                        { label: "Coordonnées", value: inc.declaration.reporterContact },
                      ]
                    : []),
                  { label: "Date de l'incident", value: formatDateTime(inc.occurredAt) },
                  { label: "Créé le", value: formatDateTime(inc.openedAt) },
                  {
                    label: "Ouvert par",
                    value: inc.openedBy?.fullName ?? (inc.declaration ? "—" : "Automatiquement (alerte)"),
                  },
                  { label: "Prise en charge", value: inc.acknowledgedAt ? formatDateTime(inc.acknowledgedAt) : "—" },
                  { label: "Date de qualification", value: inc.resolvedAt ? formatDateTime(inc.resolvedAt) : "—" },
                  { label: "Date de clôture", value: inc.closedAt ? formatDateTime(inc.closedAt) : "—" },
                ]}
              />
              <div>
                <p className="mb-1 text-muted-foreground text-xs">Description</p>
                <p className="whitespace-pre-line text-sm">{inc.description?.trim() ? inc.description : "—"}</p>
              </div>
              {inc.resolution ? <Resolution text={inc.resolution} /> : null}
            </CardContent>
          </Card>
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Événements associés</h2>
            <LinkedEvents incidentId={inc.id} />
          </section>
          <LinkedAlerts incidentId={inc.id} />
        </TabsContent>

        <TabsContent value="activity" className="flex flex-col gap-4">
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Notes de suivi ({notes.length})</h2>
            <Notes incident={inc} notes={notes} loading={timeline.isPending} />
          </section>
        </TabsContent>

        <TabsContent value="records" className="flex flex-col gap-4">
          <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-base">Historique</h2>
            <Card>
              <CardContent>
                {timeline.isPending ? (
                  <LoadingRows rows={4} />
                ) : timeline.isError ? (
                  <ErrorState error={timeline.error} onRetry={() => timeline.refetch()} />
                ) : historique.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Aucune entrée dans l'historique.</p>
                ) : (
                  <ol className="flex flex-col gap-3 border-l pl-4">
                    {[...historique].reverse().map((h) => (
                      <li key={h.id} className="text-sm">
                        <p className="flex items-center gap-1.5 font-medium">
                          <HistoryIcon kind={h.kind} />
                          {LIBELLES_HISTORIQUE[h.kind]}
                        </p>
                        {h.content ? <p className="whitespace-pre-line">{h.content}</p> : null}
                        <p className="text-muted-foreground text-xs">
                          {formatDateTime(h.createdAt)} · {h.author?.fullName ?? "Système"}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </section>
        </TabsContent>
      </Tabs>

      {target === "resolved" ? (
        <QualifyDialog incident={inc} open onClose={() => setTarget(null)} />
      ) : (
        <StatusDialog key={target ?? "aucun"} incident={inc} target={target} onClose={() => setTarget(null)} />
      )}
    </div>
  );
}

function RetourListe() {
  return (
    <div>
      <Button variant="ghost" size="sm" asChild>
        <Link href="/dashboard/incidents" prefetch={false}>
          <ArrowLeft data-icon="inline-start" />
          Incidents
        </Link>
      </Button>
    </div>
  );
}

function libelleAction(from: IncidentStatus, to: IncidentStatus): string {
  if (to === "in_progress") return from === "resolved" ? "Rouvrir l'incident" : "Prendre en charge";
  if (to === "resolved") return "Qualifier l'incident";
  if (to === "closed") return "Clôturer l'incident";
  return incidentStatusMeta[to].action;
}

function ActionIcon({ from, to, menu = false }: { from: IncidentStatus; to: IncidentStatus; menu?: boolean }) {
  const props = menu ? {} : { "data-icon": "inline-start" };
  if (to === "in_progress") return from === "resolved" ? <RotateCcw {...props} /> : <Play {...props} />;
  if (to === "resolved") return <ClipboardCheck {...props} />;
  return <Lock {...props} />;
}

const LIBELLES_HISTORIQUE: Record<IncidentTimelineKind, string> = {
  comment: "Note",
  status_change: "Changement de statut",
  assignment: "Affectation",
  attachment: "Pièce jointe",
  system: "Système",
};

function HistoryIcon({ kind }: { kind: IncidentTimelineKind }) {
  const className = "size-3.5 text-muted-foreground";
  if (kind === "status_change") return <ArrowRightLeft className={className} />;
  if (kind === "system") return <FolderPlus className={className} />;
  return <MessageSquare className={className} />;
}

/** Transitions du dossier, au format des fenêtres de confirmation de la maquette. */
function StatusDialog({
  incident,
  target,
  onClose,
}: {
  incident: Incident;
  target: IncidentStatus | null;
  onClose: () => void;
}) {
  const change = useChangeIncidentStatus();
  const exigeResolution = target === "resolved" || target === "closed";
  // La clôture repart d'un compte rendu vide quand le dossier porte une qualification structurée.
  const [resolution, setResolution] = useState(
    exigeResolution && !readQualification(incident.resolution) ? (incident.resolution ?? "") : "",
  );
  const [submitted, setSubmitted] = useState(false);
  if (!target) return null;

  const reouverture = incident.status === "resolved" && target === "in_progress";
  const invalide = exigeResolution && resolution.trim().length < INCIDENT_RESOLUTION_MIN_LENGTH;
  const copie: Record<IncidentStatus, { description: string; label: string }> = {
    open: { description: "", label: "Confirmer" },
    in_progress: reouverture
      ? { description: "La qualification est à revoir : le dossier repasse en cours.", label: "Rouvrir" }
      : {
          description: "Le dossier est pris en charge ; la date de prise en charge est enregistrée.",
          label: "Prendre en charge",
        },
    // « resolved » passe par QualifyDialog ; conservé pour le typage.
    resolved: { description: "", label: "Valider la qualification" },
    closed: {
      description: "Un dossier clôturé est définitif : il ne change plus de statut et ne reçoit plus de note.",
      label: "Clôturer",
    },
  };

  function confirmer() {
    setSubmitted(true);
    if (!target || invalide) return;
    change.mutate(
      { id: incident.id, payload: { status: target, resolution: exigeResolution ? resolution.trim() : null } },
      {
        onSuccess: (apres) => {
          toast.success(`${apres.reference} : ${incidentStatusMeta[apres.status].label.toLowerCase()}`);
          onClose();
        },
        onError: (error) => toast.error("Changement impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={libelleAction(incident.status, target)}
      description={copie[target].description}
      confirmLabel={copie[target].label}
      loading={change.isPending}
      onConfirm={confirmer}
    >
      {exigeResolution ? (
        <Field data-invalid={submitted && invalide}>
          <FieldLabel htmlFor="incident-resolution">Compte rendu de clôture</FieldLabel>
          <Textarea
            id="incident-resolution"
            rows={4}
            maxLength={2000}
            value={resolution}
            aria-invalid={submitted && invalide}
            onChange={(e) => setResolution(e.target.value)}
          />
          <FieldDescription role={submitted && invalide ? "alert" : undefined}>
            {submitted && invalide
              ? `Au moins ${INCIDENT_RESOLUTION_MIN_LENGTH} caractères.`
              : "Obligatoire : bilan du dossier, ou pourquoi il est clôturé."}
          </FieldDescription>
        </Field>
      ) : null}
    </ConfirmDialog>
  );
}

/** Événements absorbés par les alertes du dossier (déclencheur et répétitions). */
function LinkedEvents({ incidentId }: { incidentId: string }) {
  const events = useEvents({ incidentId, perPage: 20 });
  if (events.isPending) return <LoadingRows rows={3} />;
  if (events.isError) return <ErrorState error={events.error} onRetry={() => events.refetch()} />;
  const rows = events.data.data;
  if (rows.length === 0) return <EmptyState title="Aucun événement associé" />;
  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <ol className="flex flex-col gap-3 border-l pl-4">
          {rows.map((e) => (
            <li key={e.id} className="text-sm">
              <p className="font-medium">
                {e.label}{" "}
                <span className="font-mono text-muted-foreground text-xs">{e.vehicle?.registration ?? ""}</span>
              </p>
              {e.speedKph !== null || e.actualValue !== null ? (
                <p className="text-muted-foreground">
                  {e.actualValue !== null && e.thresholdValue !== null
                    ? `Mesuré ${e.actualValue} pour un seuil de ${e.thresholdValue}`
                    : e.speedKph !== null
                      ? `Vitesse ${e.speedKph} km/h`
                      : null}
                </p>
              ) : null}
              <p className="text-muted-foreground text-xs">
                {formatDateTime(e.occurredAt)} · {eventSeverityMeta[e.severity].label}
              </p>
            </li>
          ))}
        </ol>
        {events.data.meta.total > rows.length ? (
          <p className="text-muted-foreground text-xs">
            {rows.length} événements les plus récents sur {events.data.meta.total}.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function LinkedAlerts({ incidentId }: { incidentId: string }) {
  const alerts = useAlerts({ incidentId, perPage: 50 });
  const rows = alerts.data?.data ?? [];
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-base">Alertes associées ({alerts.data?.meta.total ?? "…"})</h2>
      {alerts.isPending ? (
        <LoadingRows rows={3} />
      ) : alerts.isError ? (
        <ErrorState error={alerts.error} onRetry={() => alerts.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="Aucune alerte associée" />
      ) : (
        <Card>
          <CardContent className="flex flex-col divide-y">
            {rows.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <Link
                    href={`/dashboard/alerts?alert=${a.id}`}
                    prefetch={false}
                    className="font-medium text-sm hover:underline"
                  >
                    {a.label}
                  </Link>
                  <p className="text-muted-foreground text-xs">
                    {formatDateTime(a.triggeredAt)}
                    {a.occurrences > 1 ? ` · ${a.occurrences} occurrences` : ""}
                    {a.location ? ` · ${a.location.lat.toFixed(5)}, ${a.location.lng.toFixed(5)}` : ""}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <StatusBadge tone={eventSeverityMeta[a.severity].tone}>
                    {eventSeverityMeta[a.severity].label}
                  </StatusBadge>
                  <StatusBadge tone={alertStatusMeta[a.status].tone}>{alertStatusMeta[a.status].label}</StatusBadge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </section>
  );
}

function Notes({ incident, notes, loading }: { incident: Incident; notes: IncidentTimelineEntry[]; loading: boolean }) {
  const [text, setText] = useState("");
  const addNote = useAddIncidentNote();
  const clos = incident.status === "closed";

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        {loading ? (
          <LoadingRows rows={3} />
        ) : notes.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aucune note pour l'instant.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {[...notes].reverse().map((n) => (
              <li key={n.id} className="rounded-lg border p-3 text-sm">
                <p className="flex items-center gap-1.5 text-muted-foreground text-xs">
                  <MessageSquare className="size-3" />
                  {n.author?.fullName ?? "Système"} · {formatDateTime(n.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-line">{n.content}</p>
              </li>
            ))}
          </ul>
        )}
        {clos ? null : (
          <div className="flex flex-col gap-2">
            <Textarea
              rows={2}
              maxLength={INCIDENT_NOTE_MAX_LENGTH}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ex. : technicien envoyé sur site, client rappelé…"
              aria-label="Nouvelle note de suivi"
            />
            <Button
              size="sm"
              className="w-fit"
              disabled={text.trim().length < 2 || addNote.isPending}
              onClick={() =>
                addNote.mutate(
                  { id: incident.id, content: text.trim() },
                  {
                    onSuccess: () => {
                      setText("");
                      toast.success("Note ajoutée");
                    },
                    onError: (error) => toast.error("Ajout impossible", { description: getErrorMessage(error) }),
                  },
                )
              }
            >
              Enregistrer la note
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Qualification structurée (« Qualifier l'incident ») ou compte rendu libre (anciens dossiers, clôture). */
function Resolution({ text }: { text: string }) {
  const q = readQualification(text);
  if (!q) {
    return (
      <div className="rounded-lg border bg-muted/30 p-3">
        <p className="mb-1 font-medium text-sm">Compte rendu</p>
        <p className="whitespace-pre-line text-sm">{text}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 font-medium text-sm">
        <ClipboardCheck className="size-4 text-muted-foreground" />
        Qualification technique
      </p>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Nom de l'incident", q.name],
          ["Date de l'analyse", q.analyzedAt],
          ["Catégorie d'événement", q.eventCategory],
          ["Événement", q.event],
          ["Type d'incident", q.incidentType],
          ["Priorité", q.priority],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="mb-1 text-muted-foreground text-xs">Description technique</p>
        <p className="whitespace-pre-line text-sm">{q.description.trim() || "—"}</p>
      </div>
    </div>
  );
}
