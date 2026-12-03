"use client";

import { useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { OrganizationSelect } from "@/features/common/organization/organization-select";
import { useCreateIncident } from "@/hooks/api/use-incidents";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { getErrorMessage } from "@/lib/axios";
import {
  INCIDENT_CATEGORIES,
  INCIDENT_DESCRIPTION_MAX_LENGTH,
  INCIDENT_SEVERITIES,
  type IncidentCategory,
  type IncidentSeverity,
  incidentCategoryLabels,
  incidentSeverityMeta,
} from "@/types/incident";

const NONE = "__none__";
const TITLE_MIN_LENGTH = 3;
const TITLE_MAX_LENGTH = 160;

type Champ = "organizationId" | "title" | "category" | "occurredAt";
type Erreurs = Partial<Record<Champ, string>>;

function localNow(): string {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/**
 * Ouverture d'un dossier par le super administrateur — POST /admin/incidents.
 * La prise en charge, la résolution et les notes se font ensuite dans la fiche.
 */
export function IncidentForm() {
  const router = useRouter();
  const create = useCreateIncident();
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [vehicleId, setVehicleId] = useState(NONE);
  const [occurredAt, setOccurredAt] = useState(localNow());
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<IncidentCategory | "">("");
  const [severity, setSeverity] = useState<IncidentSeverity>("warning");
  const [description, setDescription] = useState("");
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const vehicles = useVehicles({ organizationId, perPage: 100 }, { enabled: Boolean(organizationId) });

  function effacer(champ: Champ) {
    setErreurs((e) => {
      if (!e[champ]) return e;
      const suite = { ...e };
      delete suite[champ];
      return suite;
    });
  }

  function submit() {
    const date = new Date(occurredAt);
    const e: Erreurs = {};
    if (!organizationId) e.organizationId = "Choisissez le client.";
    if (title.trim().length < TITLE_MIN_LENGTH)
      e.title = `Le titre doit contenir au moins ${TITLE_MIN_LENGTH} caractères.`;
    if (!category) e.category = "Choisissez la catégorie.";
    if (!occurredAt || !Number.isFinite(date.getTime()) || date.getTime() > Date.now()) {
      e.occurredAt = "La date doit être valide et ne pas être future.";
    }
    setErreurs(e);
    if (Object.keys(e).length > 0 || !organizationId || !category) {
      toast.error("Vérifiez les champs signalés.");
      return;
    }

    create.mutate(
      {
        organizationId,
        title: title.trim(),
        category,
        severity,
        vehicleId: vehicleId === NONE ? null : vehicleId,
        description: description.trim() || null,
        occurredAt: date.toISOString(),
      },
      {
        onSuccess: (incident) => {
          toast.success("Incident créé", { description: incident.reference });
          router.push(`/dashboard/incidents/${incident.id}`);
        },
        onError: (error) => toast.error("Création impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Nouvel incident"
        description="Décrivez le constat. La prise en charge, la résolution et le suivi se font ensuite dans la fiche du dossier."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/dashboard/incidents" prefetch={false}>
                <ArrowLeft data-icon="inline-start" />
                Retour
              </Link>
            </Button>
            <Button disabled={create.isPending} onClick={submit}>
              {create.isPending ? <Spinner data-icon="inline-start" /> : <Save data-icon="inline-start" />}
              Enregistrer l'incident
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Constat initial</CardTitle>
          <CardDescription>
            Pour un problème signalé par un client, utilisez plutôt « Déclarer un incident » dans son espace client.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field className="gap-1.5" data-invalid={Boolean(erreurs.organizationId)}>
              <FieldLabel htmlFor="inc-client">Client</FieldLabel>
              <OrganizationSelect
                id="inc-client"
                className="w-full"
                value={organizationId}
                invalid={Boolean(erreurs.organizationId)}
                onChange={(id) => {
                  if (id !== organizationId) setVehicleId(NONE);
                  setOrganizationId(id);
                  effacer("organizationId");
                }}
              />
              {erreurs.organizationId ? (
                <FieldDescription role="alert">{erreurs.organizationId}</FieldDescription>
              ) : null}
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-vehicle">Véhicule concerné (facultatif)</FieldLabel>
              <Select value={vehicleId} onValueChange={setVehicleId} disabled={!organizationId}>
                <SelectTrigger id="inc-vehicle" className="w-full">
                  <SelectValue placeholder="Aucun véhicule" />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72">
                  <SelectGroup>
                    <SelectItem value={NONE}>Aucun véhicule</SelectItem>
                    {(vehicles.data?.data ?? []).map((vehicle) => (
                      <SelectItem key={vehicle.id} value={vehicle.id}>
                        {vehicle.registration}
                        {vehicle.label ? ` — ${vehicle.label}` : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>Seuls les véhicules du client sélectionné sont proposés.</FieldDescription>
            </Field>
            <Field className="gap-1.5 sm:col-span-2" data-invalid={Boolean(erreurs.title)}>
              <FieldLabel htmlFor="inc-title">Titre</FieldLabel>
              <Input
                id="inc-title"
                maxLength={TITLE_MAX_LENGTH}
                placeholder="Ex. : vol de carburant signalé au dépôt"
                value={title}
                aria-invalid={Boolean(erreurs.title)}
                onChange={(event) => {
                  setTitle(event.target.value);
                  effacer("title");
                }}
              />
              {erreurs.title ? <FieldDescription role="alert">{erreurs.title}</FieldDescription> : null}
            </Field>
            <Field className="gap-1.5" data-invalid={Boolean(erreurs.category)}>
              <FieldLabel htmlFor="inc-category">Catégorie</FieldLabel>
              <Select
                value={category || NONE}
                onValueChange={(value) => {
                  setCategory(INCIDENT_CATEGORIES.find((c) => c === value) ?? "");
                  effacer("category");
                }}
              >
                <SelectTrigger id="inc-category" className="w-full" aria-invalid={Boolean(erreurs.category)}>
                  <SelectValue placeholder="Choisir une catégorie" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    <SelectItem value={NONE}>Choisir une catégorie</SelectItem>
                    {INCIDENT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {incidentCategoryLabels[c]}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {erreurs.category ? <FieldDescription role="alert">{erreurs.category}</FieldDescription> : null}
            </Field>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="inc-severity">Priorité</FieldLabel>
              <Select value={severity} onValueChange={(value) => setSeverity(value as IncidentSeverity)}>
                <SelectTrigger id="inc-severity" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    {INCIDENT_SEVERITIES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {incidentSeverityMeta[s].label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field className="gap-1.5" data-invalid={Boolean(erreurs.occurredAt)}>
              <FieldLabel htmlFor="inc-date">Date et heure du constat</FieldLabel>
              <Input
                id="inc-date"
                type="datetime-local"
                max={localNow()}
                value={occurredAt}
                aria-invalid={Boolean(erreurs.occurredAt)}
                onChange={(event) => {
                  setOccurredAt(event.target.value);
                  effacer("occurredAt");
                }}
              />
              {erreurs.occurredAt ? <FieldDescription role="alert">{erreurs.occurredAt}</FieldDescription> : null}
            </Field>
            <Field className="gap-1.5 sm:col-span-2">
              <FieldLabel htmlFor="inc-description">Description du constat</FieldLabel>
              <Textarea
                id="inc-description"
                rows={5}
                maxLength={INCIDENT_DESCRIPTION_MAX_LENGTH}
                placeholder="Décrivez ce qui a été observé."
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
              <FieldDescription>
                {description.length}/{INCIDENT_DESCRIPTION_MAX_LENGTH} caractères
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  );
}
