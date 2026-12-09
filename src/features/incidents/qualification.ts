import type { EventCatalogueFamily, EventFamily } from "@/types/alert";
import type { Incident, IncidentCategory, IncidentSeverity } from "@/types/incident";

/**
 * =========================================================================
 *  QUALIFICATION D'UN INCIDENT — remplace « Résoudre l'incident »
 * =========================================================================
 *
 * Même logique que la résolution : `PATCH /admin/incidents/:id/status`
 * `{ status: "resolved", resolution }`. L'API n'ayant pas de champs dédiés,
 * la qualification est enregistrée dans `resolution` sous une forme
 * structurée (« Clé : valeur », une par ligne), relue par `parseQualification`
 * pour l'afficher dans la fiche. Limite de l'API : 2 000 caractères.
 */

export const QUALIFICATION_HEADER = "Qualification de l'incident";
export const RESOLUTION_MAX_LENGTH = 2000;

/** Catégories d'événement → familles du catalogue de l'API (`GET /admin/events/catalogue`). */
export const EVENT_CATEGORIES = [
  { value: "security", label: "Événement de sécurité", families: ["security", "driving", "engine"] },
  { value: "technical", label: "Événement technique", families: ["technical"] },
  { value: "system", label: "Événement système", families: ["system"] },
] as const satisfies ReadonlyArray<{ value: string; label: string; families: readonly EventFamily[] }>;
export type EventCategory = (typeof EVENT_CATEGORIES)[number]["value"];

export const INCIDENT_TYPES = [
  { value: "theft", label: "Vol ou tentative de vol" },
  { value: "accident", label: "Accident / choc" },
  { value: "distress", label: "Détresse (SOS)" },
  { value: "tampering", label: "Sabotage / altération du boîtier" },
  { value: "device_failure", label: "Panne du boîtier GPS" },
  { value: "communication_loss", label: "Perte de communication" },
  { value: "speeding", label: "Excès de vitesse" },
  { value: "unauthorized_use", label: "Utilisation non autorisée" },
  { value: "dangerous_driving", label: "Conduite dangereuse" },
  { value: "abnormal_immobilization", label: "Immobilisation anormale" },
  { value: "maintenance", label: "Maintenance à effectuer" },
  { value: "supervision_anomaly", label: "Anomalie de supervision" },
  { value: "other", label: "Autre" },
] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number]["value"];

export const QUALIFICATION_PRIORITIES = [
  { value: "critical", label: "Critique" },
  { value: "high", label: "Haute" },
  { value: "medium", label: "Moyenne" },
  { value: "low", label: "Basse" },
] as const;
export type QualificationPriority = (typeof QUALIFICATION_PRIORITIES)[number]["value"];

export interface Qualification {
  name: string;
  /** `AAAA-MM-JJTHH:mm` (heure locale, champ datetime-local). */
  analyzedAt: string;
  eventCategory: EventCategory;
  /** Code d'événement du catalogue (`power_cut`…), ou vide. */
  eventCode: string;
  incidentType: IncidentType;
  priority: QualificationPriority;
  description: string;
}

/** Événement proposé à la qualification : catalogue de l'API ou constat de l'opérateur. */
export interface QualificationEvent {
  code: string;
  label: string;
  category: EventCategory;
}

/**
 * Constats de sécurité que les boîtiers ne remontent pas encore comme
 * événements (absents du catalogue de l'API) mais que l'opérateur peut
 * établir à l'analyse. Préfixés `manual_` pour ne jamais se confondre avec
 * un code du catalogue.
 */
const MANUAL_EVENTS = {
  before: [
    { code: "manual_sos", label: "Bouton SOS activé", category: "security" },
    { code: "manual_gsm_jamming", label: "Détection de brouillage GSM (Jamming)", category: "security" },
  ],
  after: [
    { code: "manual_towing", label: "Remorquage du véhicule", category: "security" },
    { code: "manual_forbidden_zone", label: "Entrée dans une zone interdite", category: "security" },
    { code: "manual_crash", label: "Choc ou collision détecté", category: "security" },
    { code: "manual_harsh_driving", label: "Freinage ou accélération brusque", category: "security" },
    { code: "manual_device_opened", label: "Ouverture ou manipulation du boîtier", category: "technical" },
  ],
} as const satisfies Record<string, readonly QualificationEvent[]>;

/** Type proposé selon l'événement à l'origine du dossier. */
const TYPE_BY_EVENT: Record<string, IncidentType> = {
  tracker_disconnected: "tampering",
  power_cut: "tampering",
  gps_antenna_disconnected: "tampering",
  overspeed: "speeding",
  schedule_violation: "unauthorized_use",
  geofence_entry: "supervision_anomaly",
  geofence_exit: "unauthorized_use",
  site_entry: "supervision_anomaly",
  site_exit: "supervision_anomaly",
  parking_duration: "abnormal_immobilization",
  engine_cut: "abnormal_immobilization",
  vehicle_battery_low: "maintenance",
  abnormal_voltage: "maintenance",
  gps_signal_lost: "communication_loss",
  gps_unavailable: "communication_loss",
  gsm_lost: "communication_loss",
  tracker_offline: "communication_loss",
  transmission_error: "communication_loss",
  remote_command_failed: "device_failure",
  manual_sos: "distress",
  manual_gsm_jamming: "tampering",
  manual_towing: "theft",
  manual_forbidden_zone: "unauthorized_use",
  manual_crash: "accident",
  manual_harsh_driving: "dangerous_driving",
  manual_device_opened: "tampering",
};

/** Type proposé pour un événement (le formulaire le pré-sélectionne au changement d'événement). */
export function suggestedType(code: string): IncidentType | undefined {
  return TYPE_BY_EVENT[code];
}

/** Type proposé selon la catégorie du dossier (à défaut d'événement connu). */
const TYPE_BY_CATEGORY: Record<IncidentCategory, IncidentType> = {
  theft: "theft",
  accident: "accident",
  breakdown: "maintenance",
  speeding: "speeding",
  unauthorized_use: "unauthorized_use",
  geofence_breach: "unauthorized_use",
  device_issue: "device_failure",
  other: "other",
};

const PRIORITY_BY_SEVERITY: Record<IncidentSeverity, QualificationPriority> = {
  critical: "critical",
  warning: "high",
  info: "medium",
};

/** Catégorie d'événement d'une famille du catalogue. */
export function categoryOfFamily(family: EventFamily | null | undefined): EventCategory | null {
  if (!family) return null;
  return EVENT_CATEGORIES.find((c) => (c.families as readonly string[]).includes(family))?.value ?? null;
}

/** Tous les événements proposables (catalogue + constats), toutes catégories. */
export function qualificationEvents(catalogue: readonly EventCatalogueFamily[]): QualificationEvent[] {
  const duCatalogue = (category: EventCategory) => {
    const familles = EVENT_CATEGORIES.find((c) => c.value === category)?.families ?? [];
    return familles.flatMap((f) =>
      (catalogue.find((c) => c.family === f)?.events ?? []).map((e) => ({ code: e.code, label: e.label, category })),
    );
  };
  const manuels = (liste: readonly QualificationEvent[], category: EventCategory) =>
    liste.filter((e) => e.category === category);
  return EVENT_CATEGORIES.flatMap((c) => [
    ...manuels(MANUAL_EVENTS.before, c.value),
    ...duCatalogue(c.value),
    ...manuels(MANUAL_EVENTS.after, c.value),
  ]);
}

/** Événements d'une catégorie. */
export function eventsOfCategory(catalogue: readonly EventCatalogueFamily[], category: EventCategory) {
  return qualificationEvents(catalogue).filter((e) => e.category === category);
}

function maintenantLocal(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/**
 * Valeurs initiales : une qualification déjà enregistrée est reprise ;
 * sinon, elles se déduisent du dossier et de son premier événement.
 */
export function initialQualification(
  incident: Incident,
  catalogue: readonly EventCatalogueFamily[],
  firstEvent: { type: string; family: EventFamily } | null,
): Qualification {
  const existante = parseQualification(incident.resolution, catalogue);
  if (existante) return { ...existante, analyzedAt: maintenantLocal() };

  // Événement d'origine : celui du dossier, sinon un événement du catalogue portant le même intitulé.
  const parIntitule = catalogue
    .flatMap((f) => f.events)
    .find((e) => e.label.toLowerCase() === incident.title.trim().toLowerCase());
  const code = firstEvent?.type ?? parIntitule?.code ?? "";
  const famille = firstEvent?.family ?? parIntitule?.family ?? null;
  return {
    name: incident.title,
    analyzedAt: maintenantLocal(),
    eventCategory: categoryOfFamily(famille) ?? (incident.category === "device_issue" ? "technical" : "security"),
    eventCode: code,
    incidentType: TYPE_BY_EVENT[code] ?? TYPE_BY_CATEGORY[incident.category] ?? "other",
    priority: PRIORITY_BY_SEVERITY[incident.severity],
    description: incident.description ?? "",
  };
}

const label = <T extends { value: string; label: string }>(list: readonly T[], value: string) =>
  list.find((x) => x.value === value)?.label ?? value;

function dateFr(local: string): string {
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return local;
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" }).format(d);
}

/** Texte enregistré dans `resolution` (lisible tel quel dans l'historique et l'API). */
export function formatQualification(q: Qualification, catalogue: readonly EventCatalogueFamily[]): string {
  const evenement = qualificationEvents(catalogue).find((e) => e.code === q.eventCode);
  const lignes = [
    QUALIFICATION_HEADER,
    `Nom : ${q.name.trim()}`,
    `Date de l'analyse : ${dateFr(q.analyzedAt)}`,
    `Catégorie d'événement : ${label(EVENT_CATEGORIES, q.eventCategory)}`,
    `Événement : ${evenement?.label ?? "—"}${q.eventCode ? ` [${q.eventCode}]` : ""}`,
    `Type d'incident : ${label(INCIDENT_TYPES, q.incidentType)}`,
    `Priorité : ${label(QUALIFICATION_PRIORITIES, q.priority)}`,
    "",
    "Description technique :",
  ];
  const entete = lignes.join("\n");
  const reste = RESOLUTION_MAX_LENGTH - entete.length - 1;
  return `${entete}\n${q.description.trim().slice(0, Math.max(0, reste))}`;
}

/** Qualification affichée dans la fiche (valeurs lisibles). */
export interface QualificationView {
  name: string;
  analyzedAt: string;
  eventCategory: string;
  event: string;
  incidentType: string;
  priority: string;
  description: string;
}

function champs(text: string): { valeurs: Map<string, string>; description: string } | null {
  if (!text.startsWith(QUALIFICATION_HEADER)) return null;
  const [entete, ...corps] = text.split("\nDescription technique :");
  const valeurs = new Map<string, string>();
  for (const ligne of entete.split("\n").slice(1)) {
    const i = ligne.indexOf(" : ");
    if (i > 0) valeurs.set(ligne.slice(0, i).trim(), ligne.slice(i + 3).trim());
  }
  return { valeurs, description: corps.join("\nDescription technique :").replace(/^\n/, "") };
}

/** Lecture pour l'affichage ; `null` si la résolution n'est pas une qualification. */
export function readQualification(text: string | null): QualificationView | null {
  const c = text ? champs(text) : null;
  if (!c) return null;
  const v = (k: string) => c.valeurs.get(k) ?? "—";
  return {
    name: v("Nom"),
    analyzedAt: v("Date de l'analyse"),
    eventCategory: v("Catégorie d'événement"),
    event: v("Événement").replace(/\s*\[[^\]]+\]$/, ""),
    incidentType: v("Type d'incident"),
    priority: v("Priorité"),
    description: c.description,
  };
}

/** Relecture pour pré-remplir le formulaire (requalification). */
export function parseQualification(
  text: string | null,
  catalogue: readonly EventCatalogueFamily[],
): Qualification | null {
  const c = text ? champs(text) : null;
  if (!c) return null;
  const code = /\[([^\]]+)\]$/.exec(c.valeurs.get("Événement") ?? "")?.[1] ?? "";
  const categorie = qualificationEvents(catalogue).find((e) => e.code === code)?.category;
  const valeur = <V extends string>(list: ReadonlyArray<{ value: V; label: string }>, cle: string, defaut: V): V =>
    list.find((x) => x.label === c.valeurs.get(cle))?.value ?? defaut;
  return {
    name: c.valeurs.get("Nom") ?? "",
    analyzedAt: "",
    eventCategory: categorie ?? valeur(EVENT_CATEGORIES, "Catégorie d'événement", "security"),
    eventCode: code,
    incidentType: valeur(INCIDENT_TYPES, "Type d'incident", "other"),
    priority: valeur(QUALIFICATION_PRIORITIES, "Priorité", "medium"),
    description: c.description,
  };
}
