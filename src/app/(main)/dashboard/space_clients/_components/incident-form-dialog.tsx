"use client";

import { useEffect, useState } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OrganizationSelect } from "@/features/common/organization/organization-select";
import { DriverVehicleSelect } from "@/features/driver/driver-selects";
import { useCreateIncident } from "@/hooks/api/use-incidents";
import { getErrorMessage } from "@/lib/axios";
import {
  INCIDENT_CATEGORIES,
  INCIDENT_SEVERITIES,
  type Incident,
  type IncidentCategory,
  type IncidentSeverity,
  incidentCategoryLabels,
  incidentSeverityMeta,
} from "@/types/incident";

interface Draft {
  title: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  vehicleId: string | null;
  description: string;
  /** `datetime-local` (heure du poste). */
  occurredAt: string;
}

/** Maintenant, au format de `<input type="datetime-local">`. */
function maintenantLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

const vide = (): Draft => ({
  title: "",
  category: "other",
  severity: "warning",
  vehicleId: null,
  description: "",
  occurredAt: maintenantLocal(),
});

/**
 * Ouvrir un dossier d'incident.
 *  - depuis l'espace client : `organizationId` fixé (l'organisation de l'espace) ;
 *  - depuis la gestion des incidents : pas d'`organizationId`, le super administrateur choisit le client.
 */
export function IncidentFormDialog({
  organizationId: organisationFixee,
  open,
  onOpenChange,
  onCreated,
}: {
  organizationId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Appelé avec le dossier créé (ex. : ouvrir sa fiche). */
  onCreated?: (incident: Incident) => void;
}) {
  const create = useCreateIncident();
  const [draft, setDraft] = useState<Draft>(vide);
  const [submitted, setSubmitted] = useState(false);
  const [organisationChoisie, setOrganisationChoisie] = useState<string | undefined>(undefined);
  const organizationId = organisationFixee ?? organisationChoisie;

  useEffect(() => {
    if (open) {
      setDraft(vide());
      setSubmitted(false);
      setOrganisationChoisie(undefined);
    }
  }, [open]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const titreInvalide = draft.title.trim().length < 3;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (titreInvalide || !organizationId) return;
    create.mutate(
      {
        organizationId,
        title: draft.title.trim(),
        category: draft.category,
        severity: draft.severity,
        vehicleId: draft.vehicleId,
        description: draft.description.trim() || null,
        occurredAt: draft.occurredAt ? new Date(draft.occurredAt).toISOString() : undefined,
      },
      {
        onSuccess: (incident) => {
          toast.success("Incident ouvert", { description: `${incident.reference} — ${incident.title}` });
          onOpenChange(false);
          onCreated?.(incident);
        },
        onError: (error) => toast.error("Ouverture impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !create.isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nouvel incident</DialogTitle>
          <DialogDescription>
            Le dossier reçoit une référence (INC-AAAA-000123) et s'ouvre au statut « Ouvert ».
          </DialogDescription>
        </DialogHeader>
        <form id="incident-form" noValidate onSubmit={submit}>
          <FieldGroup className="gap-4">
            {organisationFixee ? null : (
              <Field className="gap-1.5" data-invalid={submitted && !organizationId}>
                <FieldLabel htmlFor="incident-organization">Client</FieldLabel>
                <OrganizationSelect
                  id="incident-organization"
                  value={organisationChoisie}
                  invalid={submitted && !organizationId}
                  onChange={(id) => {
                    setOrganisationChoisie(id);
                    set("vehicleId", null);
                  }}
                />
                {submitted && !organizationId ? (
                  <FieldDescription className="text-destructive">Choisissez le client concerné.</FieldDescription>
                ) : null}
              </Field>
            )}
            <Field className="gap-1.5" data-invalid={submitted && titreInvalide}>
              <FieldLabel htmlFor="incident-title">Titre</FieldLabel>
              <Input
                id="incident-title"
                value={draft.title}
                maxLength={160}
                placeholder="Ex. : vol de carburant signalé"
                aria-invalid={submitted && titreInvalide}
                onChange={(e) => set("title", e.target.value)}
              />
              {submitted && titreInvalide ? (
                <FieldDescription className="text-destructive">3 caractères au moins.</FieldDescription>
              ) : null}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field className="gap-1.5">
                <FieldLabel htmlFor="incident-category">Catégorie</FieldLabel>
                <Select value={draft.category} onValueChange={(v) => set("category", v as IncidentCategory)}>
                  <SelectTrigger id="incident-category" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectGroup>
                      {INCIDENT_CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {incidentCategoryLabels[c]}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <Field className="gap-1.5">
                <FieldLabel htmlFor="incident-severity">Gravité</FieldLabel>
                <Select value={draft.severity} onValueChange={(v) => set("severity", v as IncidentSeverity)}>
                  <SelectTrigger id="incident-severity" className="w-full">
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
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field className="gap-1.5">
                <FieldLabel htmlFor="incident-vehicle">Véhicule</FieldLabel>
                <DriverVehicleSelect
                  id="incident-vehicle"
                  organizationId={organizationId ?? null}
                  disabled={!organizationId}
                  value={draft.vehicleId}
                  onChange={(id) => set("vehicleId", id)}
                />
              </Field>
              <Field className="gap-1.5">
                <FieldLabel htmlFor="incident-occurred">Survenu le</FieldLabel>
                <Input
                  id="incident-occurred"
                  type="datetime-local"
                  value={draft.occurredAt}
                  max={maintenantLocal()}
                  onChange={(e) => set("occurredAt", e.target.value)}
                />
              </Field>
            </div>
            <Field className="gap-1.5">
              <FieldLabel htmlFor="incident-description">Description</FieldLabel>
              <Textarea
                id="incident-description"
                rows={4}
                maxLength={2000}
                value={draft.description}
                placeholder="Circonstances, lieu, personnes prévenues…"
                onChange={(e) => set("description", e.target.value)}
              />
            </Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            Annuler
          </Button>
          <Button type="submit" form="incident-form" disabled={create.isPending}>
            Ouvrir l'incident
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
