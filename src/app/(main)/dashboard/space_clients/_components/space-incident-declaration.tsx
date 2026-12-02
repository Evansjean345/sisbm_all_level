"use client";

import { type FormEvent, useState } from "react";

import Link from "next/link";

import { ArrowUpRight, Plus, Send, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";

import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDeclareIncident, useIncidents } from "@/hooks/api/use-incidents";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { getErrorMessage } from "@/lib/axios";
import { formatDateTime } from "@/lib/format";
import {
  declarationNatureLabel,
  INCIDENT_DECLARATION_NATURES,
  INCIDENT_DECLARATION_REPORTER_CONTACT_MAX_LENGTH,
  INCIDENT_DECLARATION_REPORTER_NAME_MAX_LENGTH,
  INCIDENT_DESCRIPTION_MAX_LENGTH,
  type IncidentDeclarationNature,
  incidentClientStatusMeta,
  incidentStatusMeta,
} from "@/types/incident";

const NONE = "__none__";

type Champ =
  | "vehicleId"
  | "occurredAt"
  | "nature"
  | "description"
  | "reporterName"
  | "reporterContact";
type Erreurs = Partial<Record<Champ, string>>;

/** Maintenant, au format de `<input type="datetime-local">` (heure du poste). */
function maintenantLocal(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

/**
 * Déclarer un incident POUR LE COMPTE du client (super administrateur).
 *
 * Le client décrit ce qu'il a constaté — véhicule, date, nature du constat,
 * description — et qui le signale. L'API en déduit le dossier (titre,
 * catégorie, gravité) ; l'historique montre les déclarations avec le statut
 * de suivi tel que le client le verrait.
 */
export function SpaceIncidentDeclaration({
  organizationId,
}: {
  organizationId: string;
}) {
  const vehicles = useVehicles(
    { organizationId, perPage: 100 },
    { enabled: Boolean(organizationId) },
  );
  const declarations = useIncidents({
    organizationId,
    declared: true,
    perPage: 50,
  });
  const declare = useDeclareIncident();

  const [formOpen, setFormOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [occurredAt, setOccurredAt] = useState(maintenantLocal);
  const [nature, setNature] = useState<IncidentDeclarationNature | "">("");
  const [description, setDescription] = useState("");
  const [reporterName, setReporterName] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [erreurs, setErreurs] = useState<Erreurs>({});

  const vehicules = vehicles.data?.data ?? [];
  const lignes = declarations.data?.data ?? [];
  const aucunVehicule =
    !vehicles.isPending && !vehicles.isError && vehicules.length === 0;

  function reinitialiser() {
    setVehicleId("");
    setOccurredAt(maintenantLocal());
    setNature("");
    setDescription("");
    setReporterName("");
    setReporterContact("");
    setErreurs({});
  }

  function effacer(champ: Champ) {
    setErreurs((e) => {
      if (!e[champ]) return e;
      const suite = { ...e };
      delete suite[champ];
      return suite;
    });
  }

  function envoyer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const date = new Date(occurredAt);
    const e: Erreurs = {};
    if (!vehicules.some((v) => v.id === vehicleId))
      e.vehicleId = "Choisissez un véhicule de ce client.";
    if (!Number.isFinite(date.getTime()))
      e.occurredAt = "Renseignez une date et une heure valides.";
    else if (date.getTime() > Date.now())
      e.occurredAt =
        "La date et l’heure du constat ne peuvent pas être dans le futur.";
    if (!nature) e.nature = "Choisissez la nature du constat.";
    if (!description.trim()) e.description = "Décrivez le problème constaté.";
    if (!reporterName.trim())
      e.reporterName = "Renseignez le nom du déclarant.";
    if (!reporterContact.trim())
      e.reporterContact = "Renseignez ses coordonnées.";
    setErreurs(e);
    if (Object.keys(e).length > 0 || !nature) {
      toast.error("Vérifiez les champs signalés.");
      return;
    }

    declare.mutate(
      {
        organizationId,
        vehicleId,
        occurredAt: date.toISOString(),
        nature,
        description: description.trim(),
        reporterName: reporterName.trim(),
        reporterContact: reporterContact.trim(),
      },
      {
        onSuccess: (incident) => {
          toast.success("Déclaration enregistrée", {
            description: `${incident.reference} — ${incident.title}`,
          });
          reinitialiser();
          setFormOpen(false);
        },
        onError: (error) =>
          toast.error("Envoi impossible", {
            description: getErrorMessage(error),
          }),
      },
    );
  }

  let aideVehicule = "La liste est limitée aux véhicules de ce client.";
  if (vehicles.isPending) aideVehicule = "Chargement des véhicules…";
  else if (vehicles.isError)
    aideVehicule = "Impossible de charger les véhicules de ce client.";
  else if (aucunVehicule)
    aideVehicule = "Aucun véhicule n’est rattaché à ce client.";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-semibold text-xl tracking-tight">
            Déclarer un incident
          </h2>
          <p className="text-muted-foreground text-sm">
            Saisissez, pour le compte du client, un problème constaté sur un de
            ses véhicules. Le dossier est ouvert et suivi par l’équipe SISBM.
          </p>
        </div>
        <Button
          variant={formOpen ? "outline" : "default"}
          disabled={declare.isPending}
          onClick={() => {
            if (formOpen) reinitialiser();
            setFormOpen((o) => !o);
          }}
        >
          {formOpen ? (
            <X data-icon="inline-start" />
          ) : (
            <Plus data-icon="inline-start" />
          )}
          {formOpen ? "Annuler" : "Nouvelle déclaration"}
        </Button>
      </div>

      {formOpen ? (
        <Card>
          <CardHeader>
            <CardTitle>Nouvelle déclaration de constat</CardTitle>
            <CardDescription>
              Décrivez ce que le client a observé : il n’a pas à identifier la
              cause technique.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={envoyer} noValidate>
              <FieldGroup className="grid gap-4 md:grid-cols-2">
                <Field data-invalid={Boolean(erreurs.vehicleId)}>
                  <FieldLabel htmlFor="declaration-vehicle">
                    Véhicule concerné
                  </FieldLabel>
                  <Select
                    value={vehicleId || NONE}
                    onValueChange={(v) => {
                      setVehicleId(v === NONE ? "" : v);
                      effacer("vehicleId");
                    }}
                    disabled={
                      vehicles.isPending || vehicles.isError || aucunVehicule
                    }
                  >
                    <SelectTrigger
                      id="declaration-vehicle"
                      className="w-full"
                      aria-invalid={Boolean(erreurs.vehicleId)}
                    >
                      <SelectValue placeholder="Choisir un véhicule" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-72">
                      <SelectGroup>
                        <SelectItem value={NONE}>
                          Choisir un véhicule
                        </SelectItem>
                        {vehicules.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            {v.registration}
                            {v.label ? ` — ${v.label}` : ""}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  <FieldDescription
                    role={vehicles.isError ? "alert" : undefined}
                  >
                    {aideVehicule}
                  </FieldDescription>
                  {erreurs.vehicleId ? (
                    <FieldDescription role="alert">
                      {erreurs.vehicleId}
                    </FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(erreurs.occurredAt)}>
                  <FieldLabel htmlFor="declaration-occurred-at">
                    Date et heure du constat
                  </FieldLabel>
                  <Input
                    id="declaration-occurred-at"
                    type="datetime-local"
                    max={maintenantLocal()}
                    value={occurredAt}
                    aria-invalid={Boolean(erreurs.occurredAt)}
                    onChange={(e) => {
                      setOccurredAt(e.target.value);
                      effacer("occurredAt");
                    }}
                  />
                  {erreurs.occurredAt ? (
                    <FieldDescription role="alert">
                      {erreurs.occurredAt}
                    </FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(erreurs.nature)}>
                  <FieldLabel htmlFor="declaration-nature">
                    Nature du constat
                  </FieldLabel>
                  <Select
                    value={nature || NONE}
                    onValueChange={(v) => {
                      setNature(
                        INCIDENT_DECLARATION_NATURES.find((n) => n.value === v)
                          ?.value ?? "",
                      );
                      effacer("nature");
                    }}
                  >
                    <SelectTrigger
                      id="declaration-nature"
                      className="w-full"
                      aria-invalid={Boolean(erreurs.nature)}
                    >
                      <SelectValue placeholder="Choisir une situation" />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-72">
                      <SelectGroup>
                        <SelectItem value={NONE}>
                          Choisir une situation
                        </SelectItem>
                        {INCIDENT_DECLARATION_NATURES.map((n) => (
                          <SelectItem key={n.value} value={n.value}>
                            {n.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {erreurs.nature ? (
                    <FieldDescription role="alert">
                      {erreurs.nature}
                    </FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(erreurs.reporterName)}>
                  <FieldLabel htmlFor="declaration-reporter">
                    Nom du déclarant
                  </FieldLabel>
                  <Input
                    id="declaration-reporter"
                    autoComplete="off"
                    maxLength={INCIDENT_DECLARATION_REPORTER_NAME_MAX_LENGTH}
                    placeholder="Personne qui signale le problème"
                    value={reporterName}
                    aria-invalid={Boolean(erreurs.reporterName)}
                    onChange={(e) => {
                      setReporterName(e.target.value);
                      effacer("reporterName");
                    }}
                  />
                  {erreurs.reporterName ? (
                    <FieldDescription role="alert">
                      {erreurs.reporterName}
                    </FieldDescription>
                  ) : null}
                </Field>

                <Field data-invalid={Boolean(erreurs.reporterContact)}>
                  <FieldLabel htmlFor="declaration-contact">
                    Coordonnées du déclarant
                  </FieldLabel>
                  <Input
                    id="declaration-contact"
                    autoComplete="off"
                    maxLength={INCIDENT_DECLARATION_REPORTER_CONTACT_MAX_LENGTH}
                    placeholder="Téléphone ou adresse e-mail"
                    value={reporterContact}
                    aria-invalid={Boolean(erreurs.reporterContact)}
                    onChange={(e) => {
                      setReporterContact(e.target.value);
                      effacer("reporterContact");
                    }}
                  />
                  {erreurs.reporterContact ? (
                    <FieldDescription role="alert">
                      {erreurs.reporterContact}
                    </FieldDescription>
                  ) : null}
                </Field>

                <Field
                  className="md:col-span-2"
                  data-invalid={Boolean(erreurs.description)}
                >
                  <FieldLabel htmlFor="declaration-description">
                    Description du problème
                  </FieldLabel>
                  <Textarea
                    id="declaration-description"
                    rows={4}
                    maxLength={INCIDENT_DESCRIPTION_MAX_LENGTH}
                    placeholder="Ce que le client a observé, depuis quand, ce qu’il a déjà essayé…"
                    value={description}
                    aria-invalid={Boolean(erreurs.description)}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      effacer("description");
                    }}
                  />
                  {erreurs.description ? (
                    <FieldDescription role="alert">
                      {erreurs.description}
                    </FieldDescription>
                  ) : null}
                  <FieldDescription>
                    {description.length}/{INCIDENT_DESCRIPTION_MAX_LENGTH}{" "}
                    caractères
                  </FieldDescription>
                </Field>
              </FieldGroup>

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={declare.isPending}
                  onClick={() => {
                    reinitialiser();
                    setFormOpen(false);
                  }}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  disabled={
                    declare.isPending ||
                    vehicles.isPending ||
                    vehicles.isError ||
                    aucunVehicule
                  }
                >
                  <Send data-icon="inline-start" />
                  {declare.isPending ? "Envoi…" : "Soumettre la déclaration"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Historique des déclarations</CardTitle>
          <CardDescription>
            Référence, véhicule, date et statut de suivi tel que le client le
            voit. L’analyse technique reste réservée à l’équipe SISBM.
          </CardDescription>
          <CardAction>
            <StatusBadge tone="neutral" dot={false}>
              {declarations.data?.meta.total ?? "…"}
            </StatusBadge>
          </CardAction>
        </CardHeader>
        <CardContent>
          {declarations.isPending ? <LoadingRows rows={3} /> : null}
          {declarations.isError ? (
            <ErrorState
              error={declarations.error}
              onRetry={() => declarations.refetch()}
              title="Impossible de charger les déclarations"
            />
          ) : null}
          {declarations.isSuccess && lignes.length === 0 ? (
            <EmptyState
              icon={<TriangleAlert />}
              title="Aucune déclaration pour le moment"
              description="Une déclaration enregistrée apparaîtra ici avec sa référence et son statut de suivi."
              action={
                formOpen ? undefined : (
                  <Button onClick={() => setFormOpen(true)}>
                    <Plus data-icon="inline-start" />
                    Nouvelle déclaration
                  </Button>
                )
              }
            />
          ) : null}
          {declarations.isSuccess && lignes.length > 0 ? (
            <div className="flex flex-col gap-3">
              {lignes.map((i) => {
                const suivi = incidentClientStatusMeta[i.status];
                return (
                  <article
                    key={i.id}
                    className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <Link
                        href={`/dashboard/incidents/${i.id}`}
                        prefetch={false}
                        className="inline-flex items-center gap-1 self-start font-medium font-mono text-sm hover:underline"
                      >
                        {i.reference}
                        <ArrowUpRight className="size-3.5 text-muted-foreground" />
                      </Link>
                      <p className="text-muted-foreground text-sm">
                        {i.vehicle?.registration ?? "—"} · Déclaré le{" "}
                        {formatDateTime(i.openedAt)} · constaté le{" "}
                        {formatDateTime(i.occurredAt)}
                      </p>
                      <p className="text-sm">
                        {i.declaration
                          ? declarationNatureLabel(i.declaration.nature)
                          : i.title}
                      </p>
                      {i.description ? (
                        <p className="whitespace-pre-line text-muted-foreground text-sm">
                          {i.description}
                        </p>
                      ) : null}
                      {i.declaration ? (
                        <p className="text-muted-foreground text-xs">
                          Signalé par {i.declaration.reporterName} ·{" "}
                          {i.declaration.reporterContact}
                        </p>
                      ) : null}
                      {i.resolution ? (
                        <p className="text-sm">
                          <span className="font-medium">Retour de SISBM :</span>{" "}
                          {i.resolution}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                      <StatusBadge tone={suivi.tone}>{suivi.label}</StatusBadge>
                      <span className="text-muted-foreground text-xs">
                        Dossier :{" "}
                        {incidentStatusMeta[i.status].label.toLowerCase()}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
