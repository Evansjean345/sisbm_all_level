import type { StatusTone } from "@/components/status-badge";

/**
 * Alertes et événements — routes `/admin/alerts` et `/admin/events`
 * (toutes organisations, filtre `organizationId`).
 *
 * Les alertes sont créées AUTOMATIQUEMENT par la chaîne événement → alerte →
 * incident, sans aucune validation (la double validation est supprimée,
 * l'opérateur n'intervient plus). Le super administrateur les consulte et peut,
 * s'il le souhaite, en assurer le suivi (prise en compte, résolution, clôture,
 * fausse alerte).
 */
export const ALERT_STATUSES = ["new", "acknowledged", "resolved", "closed", "false_positive"] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

/** Alertes encore ouvertes. */
export const OPEN_ALERT_STATUSES = ["new", "acknowledged"] as const satisfies readonly AlertStatus[];

/** Mêmes transitions que l'API (domain/event/code_legacy/event/event_alert_statuses.ts). */
export const ALERT_TRANSITIONS: Record<AlertStatus, readonly AlertStatus[]> = {
  new: ["acknowledged", "resolved", "closed", "false_positive"],
  acknowledged: ["resolved", "closed", "false_positive"],
  resolved: ["closed"],
  closed: [],
  false_positive: [],
};

export const EVENT_FAMILIES = ["security", "driving", "engine", "technical", "system"] as const;
export type EventFamily = (typeof EVENT_FAMILIES)[number];

export const EVENT_SEVERITIES = ["info", "warning", "critical"] as const;
export type EventSeverity = (typeof EVENT_SEVERITIES)[number];

export const alertStatusMeta: Record<AlertStatus, { label: string; tone: StatusTone; action: string }> = {
  new: { label: "Nouvelle", tone: "danger", action: "Rouvrir" },
  acknowledged: { label: "Prise en compte", tone: "warning", action: "Prendre en compte" },
  resolved: { label: "Résolue", tone: "success", action: "Résoudre" },
  closed: { label: "Clôturée", tone: "neutral", action: "Clôturer" },
  false_positive: { label: "Fausse alerte", tone: "info", action: "Fausse alerte" },
};

export const eventSeverityMeta: Record<EventSeverity, { label: string; tone: StatusTone }> = {
  info: { label: "Information", tone: "info" },
  warning: { label: "Avertissement", tone: "orange" },
  critical: { label: "Critique", tone: "danger" },
};

/** Mêmes intitulés que le fichier « LISTE DES ÉVÉNEMENTS SISBM CORE ». */
export const eventFamilyLabels: Record<EventFamily, string> = {
  security: "Sécurité",
  driving: "Conduite",
  engine: "Moteur",
  technical: "Technique",
  system: "Système",
};

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Alert {
  id: string;
  organizationId: string;
  organization: { id: string; name: string } | null;
  /** Code de l'événement (`overspeed`, `power_cut`…). */
  type: string;
  family: EventFamily | null;
  /** Intitulé de l'événement. */
  label: string;
  severity: EventSeverity;
  status: AlertStatus;
  title: string;
  message: string | null;
  vehicle: { id: string; registration: string } | null;
  eventId: string | null;
  incident: { id: string; reference: string } | null;
  subjectKey: string | null;
  /** Répétitions absorbées par l'alerte tant qu'elle reste ouverte. */
  occurrences: number;
  triggeredAt: string;
  lastOccurredAt: string | null;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  location: LatLng | null;
  context: Record<string, unknown>;
}

export interface AlertListParams {
  organizationId?: string;
  status?: AlertStatus;
  severity?: EventSeverity;
  family?: EventFamily;
  type?: string;
  vehicleId?: string;
  incidentId?: string;
  page?: number;
  perPage?: number;
}

export interface AlertList {
  data: Alert[];
  /** `counts` : alertes du périmètre par statut, indépendamment du filtre de statut. */
  meta: { total: number; page: number; perPage: number; counts: Record<AlertStatus, number> };
}

export interface ChangeAlertStatusPayload {
  status: AlertStatus;
  note?: string | null;
}

/** GET /admin/events/catalogue — les événements du fichier Excel, par famille. */
export interface EventDefinition {
  code: string;
  family: EventFamily;
  label: string;
  description: string;
  alert: boolean;
  ruleEngine: boolean;
  incident: boolean;
  severity: EventSeverity;
  incidentCategory: string | null;
  autoResolves: boolean;
}

export interface EventCatalogueFamily {
  family: EventFamily;
  label: string;
  events: EventDefinition[];
}

/** GET /admin/events — journal des événements (`incidentId` : ceux absorbés par les alertes d'un dossier). */
export interface EventRecord {
  id: string;
  organizationId: string;
  type: string;
  family: EventFamily;
  label: string;
  severity: EventSeverity;
  vehicle: { id: string; registration: string } | null;
  occurredAt: string;
  receivedAt: string;
  location: LatLng | null;
  speedKph: number | null;
  thresholdValue: number | null;
  actualValue: number | null;
}

export interface EventListParams {
  organizationId?: string;
  family?: EventFamily;
  vehicleId?: string;
  incidentId?: string;
  page?: number;
  perPage?: number;
}

export interface EventList {
  data: EventRecord[];
  meta: { total: number; page: number; perPage: number; counts: Record<EventFamily, number> };
}
