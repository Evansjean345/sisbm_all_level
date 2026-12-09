import type { StatusTone } from "@/components/status-badge";

/**
 * Incidents — routes `/admin/incidents` (toutes organisations, filtre `organizationId`).
 *
 * Cycle : open → in_progress → resolved → closed. Résoudre ou clore exige une
 * résolution ; un dossier résolu peut être rouvert ; un dossier clos est définitif.
 */
export const INCIDENT_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const INCIDENT_SEVERITIES = ["info", "warning", "critical"] as const;
export type IncidentSeverity = (typeof INCIDENT_SEVERITIES)[number];

export const INCIDENT_CATEGORIES = [
  "theft",
  "accident",
  "breakdown",
  "speeding",
  "unauthorized_use",
  "geofence_breach",
  "device_issue",
  "other",
] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

/** Mêmes transitions que l'API (domain/incident/code_legacy/incident/incident_statuses.ts). */
export const INCIDENT_TRANSITIONS: Record<IncidentStatus, readonly IncidentStatus[]> = {
  open: ["in_progress", "resolved", "closed"],
  in_progress: ["resolved", "closed"],
  resolved: ["in_progress", "closed"],
  closed: [],
};

export const INCIDENT_RESOLUTION_MIN_LENGTH = 5;

export const incidentStatusMeta: Record<IncidentStatus, { label: string; tone: StatusTone; action: string }> = {
  open: { label: "Ouvert", tone: "danger", action: "Rouvrir" },
  in_progress: { label: "En cours", tone: "warning", action: "Prendre en charge" },
  resolved: { label: "Qualifié", tone: "success", action: "Qualifier" },
  closed: { label: "Clos", tone: "neutral", action: "Clore" },
};

export const incidentSeverityMeta: Record<IncidentSeverity, { label: string; tone: StatusTone }> = {
  info: { label: "Information", tone: "info" },
  warning: { label: "Avertissement", tone: "orange" },
  critical: { label: "Critique", tone: "danger" },
};

export const incidentCategoryLabels: Record<IncidentCategory, string> = {
  theft: "Vol",
  accident: "Accident",
  breakdown: "Panne",
  speeding: "Excès de vitesse",
  unauthorized_use: "Utilisation non autorisée",
  geofence_breach: "Sortie de zone",
  device_issue: "Problème de boîtier",
  other: "Autre",
};

export interface Incident {
  id: string;
  organizationId: string;
  reference: string;
  vehicle: { id: string; registration: string } | null;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  description: string | null;
  occurredAt: string;
  openedAt: string;
  openedBy: { id: string; fullName: string } | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  resolution: string | null;
  /** Dossier déclaré pour le compte du client (espace client) : nature du constat et déclarant. */
  declaration: IncidentDeclaration | null;
  /** Origine déduite par l'API : déclaration client, super administrateur ou alerte automatique. */
  source: IncidentSource;
}

/**
 * Origine d'un dossier (déduite par l'API, pas stockée) :
 *  - client_report : déclaré pour le compte d'un client ;
 *  - sisbm_report  : ouvert à la main par le super administrateur ;
 *  - alert_center  : ouvert automatiquement par la chaîne événement → alerte → incident.
 */
export const INCIDENT_SOURCES = ["client_report", "sisbm_report", "alert_center"] as const;
export type IncidentSource = (typeof INCIDENT_SOURCES)[number];

export const incidentSourceMeta: Record<IncidentSource, { label: string; short: string; tone: StatusTone }> = {
  client_report: { label: "Déclarés par les clients", short: "Déclaration client", tone: "info" },
  sisbm_report: { label: "Créés par le SuperAdmin", short: "SuperAdmin", tone: "orange" },
  alert_center: { label: "Alertes automatiques", short: "Alerte automatique", tone: "neutral" },
};

/** Vues de suivi de la liste, en statuts de l'API. */
export const INCIDENT_PANELS = ["to_process", "processing", "completed"] as const;
export type IncidentPanel = (typeof INCIDENT_PANELS)[number];

export const incidentPanelMeta: Record<IncidentPanel, { label: string; statuses: readonly IncidentStatus[] }> = {
  to_process: { label: "À traiter", statuses: ["open"] },
  processing: { label: "En traitement", statuses: ["in_progress"] },
  completed: { label: "Terminés", statuses: ["resolved", "closed"] },
};

export interface IncidentListParams {
  organizationId?: string;
  status?: IncidentStatus;
  severity?: IncidentSeverity;
  category?: IncidentCategory;
  search?: string;
  /** `true` : déclarations faites pour le client ; `false` : les autres dossiers. */
  declared?: boolean;
  source?: IncidentSource;
  panel?: IncidentPanel;
  vehicleId?: string;
  /** Ouverture du dossier, jours inclus (AAAA-MM-JJ). */
  from?: string;
  to?: string;
  page?: number;
  perPage?: number;
}

export interface IncidentList {
  data: Incident[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    /** Par statut, indépendamment des filtres de statut et de vue de suivi. */
    counts: Record<IncidentStatus, number>;
    /** Par origine, indépendamment des filtres d'origine et de statut. */
    sources: Record<IncidentSource, number>;
  };
}

export interface CreateIncidentPayload {
  organizationId: string;
  title: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  vehicleId?: string | null;
  description?: string | null;
  /** ISO 8601 ; absent : maintenant. */
  occurredAt?: string;
}

export const INCIDENT_NOTE_MAX_LENGTH = 2000;

/** Suivi du dossier (GET /admin/incidents/:id/timeline). */
export type IncidentTimelineKind = "comment" | "status_change" | "assignment" | "attachment" | "system";

export interface IncidentTimelineEntry {
  id: string;
  kind: IncidentTimelineKind;
  content: string | null;
  author: { id: string; fullName: string } | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ChangeIncidentStatusPayload {
  status: IncidentStatus;
  resolution?: string | null;
}

/**
 * Déclaration pour le compte d'un client — POST /admin/incidents/declarations.
 *
 * Le client décrit ce qu'il observe, pas la cause technique : l'API déduit de
 * la nature du constat le titre, la catégorie et la gravité du dossier.
 */
export const INCIDENT_DECLARATION_NATURES = [
  { value: "vehicle_not_visible", label: "Véhicule non visible sur la carte" },
  { value: "data_not_updated", label: "Informations du véhicule non actualisées" },
  { value: "incorrect_position", label: "Position affichée incorrecte" },
  { value: "remote_command_failed", label: "Commande à distance sans effet" },
  { value: "starting_difficulty", label: "Difficulté de démarrage après une commande" },
  { value: "possible_damage", label: "Véhicule ou équipement apparemment endommagé" },
  { value: "other", label: "Autre problème" },
] as const;
export type IncidentDeclarationNature = (typeof INCIDENT_DECLARATION_NATURES)[number]["value"];

export const INCIDENT_DECLARATION_REPORTER_NAME_MAX_LENGTH = 120;
export const INCIDENT_DECLARATION_REPORTER_CONTACT_MAX_LENGTH = 160;
export const INCIDENT_DESCRIPTION_MAX_LENGTH = 2000;

export function declarationNatureLabel(nature: IncidentDeclarationNature): string {
  return INCIDENT_DECLARATION_NATURES.find((n) => n.value === nature)?.label ?? "Autre problème";
}

export interface IncidentDeclaration {
  nature: IncidentDeclarationNature;
  reporterName: string;
  reporterContact: string;
}

export interface DeclareIncidentPayload {
  organizationId: string;
  vehicleId: string;
  /** ISO 8601, pas dans le futur. */
  occurredAt: string;
  nature: IncidentDeclarationNature;
  description: string;
  reporterName: string;
  reporterContact: string;
}

/** Statut de suivi vu par le client : l'analyse interne reste réservée à SISBM. */
export const incidentClientStatusMeta: Record<IncidentStatus, { label: string; tone: StatusTone }> = {
  open: { label: "En cours d’analyse", tone: "info" },
  in_progress: { label: "En cours de traitement", tone: "warning" },
  resolved: { label: "Traité", tone: "success" },
  closed: { label: "Traité", tone: "success" },
};
