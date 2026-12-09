"use client";

import { useState } from "react";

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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  EVENT_CATEGORIES,
  type EventCategory,
  eventsOfCategory,
  formatQualification,
  INCIDENT_TYPES,
  type IncidentType,
  initialQualification,
  QUALIFICATION_PRIORITIES,
  type Qualification,
  type QualificationPriority,
  RESOLUTION_MAX_LENGTH,
  suggestedType,
} from "@/features/incidents/qualification";
import { useEventCatalogue, useEvents } from "@/hooks/api/use-alerts";
import { useChangeIncidentStatus } from "@/hooks/api/use-incidents";
import { getErrorMessage } from "@/lib/axios";
import { INCIDENT_RESOLUTION_MIN_LENGTH, type Incident } from "@/types/incident";

const NOM_MAX = 160;
const AUCUN = "none";

/**
 * « Qualifier l'incident » — remplace « Résoudre l'incident ». L'opérateur
 * confirme la nature du constat (catégorie, événement, type, priorité) et
 * complète l'analyse technique. Enregistré via le passage au statut
 * `resolved` (voir `qualification.ts`).
 */
export function QualifyDialog({ incident, open, onClose }: { incident: Incident; open: boolean; onClose: () => void }) {
  const catalogue = useEventCatalogue();
  // Premier événement du dossier (le plus ancien) : il oriente catégorie, événement et type.
  const events = useEvents({ incidentId: incident.id, perPage: 20 }, open);
  const pret = !catalogue.isPending && !events.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Qualifier l'incident</DialogTitle>
          <DialogDescription>
            Confirmez la nature du constat et complétez l'analyse avant de l'affecter.
          </DialogDescription>
        </DialogHeader>
        {pret ? (
          <QualifyForm
            incident={incident}
            catalogue={catalogue.data ?? []}
            firstEvent={events.data?.data.at(-1) ?? null}
            onClose={onClose}
          />
        ) : (
          <div className="flex min-h-64 items-center justify-center text-muted-foreground text-sm">
            <Spinner className="mr-2" /> Chargement du catalogue des événements…
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function QualifyForm({
  incident,
  catalogue,
  firstEvent,
  onClose,
}: {
  incident: Incident;
  catalogue: Parameters<typeof initialQualification>[1];
  firstEvent: Parameters<typeof initialQualification>[2];
  onClose: () => void;
}) {
  const change = useChangeIncidentStatus();
  const [q, setQ] = useState<Qualification>(() => initialQualification(incident, catalogue, firstEvent));
  const [submitted, setSubmitted] = useState(false);
  const set = <K extends keyof Qualification>(k: K, v: Qualification[K]) => setQ((p) => ({ ...p, [k]: v }));

  const evenements = eventsOfCategory(catalogue, q.eventCategory);
  const texte = formatQualification(q, catalogue);
  const descriptionMax = Math.max(0, RESOLUTION_MAX_LENGTH - (texte.length - q.description.trim().length));
  const erreurs = {
    name: q.name.trim().length < 3,
    analyzedAt: !q.analyzedAt || new Date(q.analyzedAt).getTime() > Date.now() + 60_000,
    eventCode: !q.eventCode,
    description: q.description.trim().length < INCIDENT_RESOLUTION_MIN_LENGTH,
  };
  const invalide = Object.values(erreurs).some(Boolean);
  const err = (k: keyof typeof erreurs) => submitted && erreurs[k];

  function changerCategorie(c: EventCategory) {
    setQ((p) => ({ ...p, eventCategory: c, eventCode: "" }));
  }

  function changerEvenement(code: string) {
    setQ((p) => ({ ...p, eventCode: code, incidentType: suggestedType(code) ?? p.incidentType }));
  }

  function valider(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (invalide) return;
    change.mutate(
      { id: incident.id, payload: { status: "resolved", resolution: texte } },
      {
        onSuccess: (apres) => {
          toast.success(`${apres.reference} : incident qualifié`);
          onClose();
        },
        onError: (error) => toast.error("Qualification impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <form onSubmit={valider} className="flex flex-col gap-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={err("name")}>
          <FieldLabel htmlFor="q-name">Nom de l'incident</FieldLabel>
          <Input
            id="q-name"
            value={q.name}
            maxLength={NOM_MAX}
            aria-invalid={err("name")}
            onChange={(e) => set("name", e.target.value)}
          />
          {err("name") ? <FieldDescription role="alert">Au moins 3 caractères.</FieldDescription> : null}
        </Field>

        <Field data-invalid={err("analyzedAt")}>
          <FieldLabel htmlFor="q-date">Date de l'analyse</FieldLabel>
          <Input
            id="q-date"
            type="datetime-local"
            value={q.analyzedAt}
            aria-invalid={err("analyzedAt")}
            onChange={(e) => set("analyzedAt", e.target.value)}
          />
          {err("analyzedAt") ? (
            <FieldDescription role="alert">Date obligatoire, pas dans le futur.</FieldDescription>
          ) : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="q-category">Catégorie d'événement</FieldLabel>
          <Select value={q.eventCategory} onValueChange={(v) => changerCategorie(v as EventCategory)}>
            <SelectTrigger id="q-category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                {EVENT_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={err("eventCode")}>
          <FieldLabel htmlFor="q-event">Événement</FieldLabel>
          <Select value={q.eventCode || AUCUN} onValueChange={(v) => changerEvenement(v === AUCUN ? "" : v)}>
            <SelectTrigger id="q-event" className="w-full" aria-invalid={err("eventCode")}>
              <SelectValue placeholder="Choisir un événement" />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              <SelectGroup>
                <SelectItem value={AUCUN} disabled>
                  Choisir un événement
                </SelectItem>
                {evenements.map((ev) => (
                  <SelectItem key={ev.code} value={ev.code}>
                    {ev.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {err("eventCode") ? <FieldDescription role="alert">Choisissez l'événement constaté.</FieldDescription> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="q-type">Type d'incident</FieldLabel>
          <Select value={q.incidentType} onValueChange={(v) => set("incidentType", v as IncidentType)}>
            <SelectTrigger id="q-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              <SelectGroup>
                {INCIDENT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="q-priority">Priorité</FieldLabel>
          <Select value={q.priority} onValueChange={(v) => set("priority", v as QualificationPriority)}>
            <SelectTrigger id="q-priority" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                {QUALIFICATION_PRIORITIES.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={err("description")} className="sm:col-span-2">
          <FieldLabel htmlFor="q-description">Description technique</FieldLabel>
          <Textarea
            id="q-description"
            rows={5}
            maxLength={descriptionMax || undefined}
            value={q.description}
            aria-invalid={err("description")}
            placeholder="Constat, vérifications effectuées, cause probable, suite à donner…"
            onChange={(e) => set("description", e.target.value)}
          />
          <FieldDescription role={err("description") ? "alert" : undefined}>
            {err("description")
              ? `Au moins ${INCIDENT_RESOLUTION_MIN_LENGTH} caractères.`
              : `Conservée dans le dossier et l'historique · ${q.description.trim().length}/${descriptionMax}`}
          </FieldDescription>
        </Field>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={change.isPending}>
          Annuler
        </Button>
        <Button type="submit" disabled={change.isPending}>
          {change.isPending ? <Spinner data-icon="inline-start" /> : null}
          Valider la qualification
        </Button>
      </DialogFooter>
    </form>
  );
}
