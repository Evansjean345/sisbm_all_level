import type { EventFamily, EventSeverity } from "@/types/alert";

/**
 * =========================================================================
 *  RAPPORTS D'ÉVÉNEMENTS — export des événements survenus sur la plateforme
 * =========================================================================
 *
 * API : `[/admin]/reports/events/{options,preview,export}`.
 *   standard       modèle prédéfini (tous, une famille, critiques) + période
 *   personnalisé   événements (types / familles), gravité, véhicules, colonnes
 * Formats : Excel (.xlsx) et PDF.
 */

export type EventReportKind = "standard" | "custom";
export type EventReportFormat = "xlsx" | "pdf";
export type StandardEventReportKey = "all" | "security" | "driving" | "engine" | "technical" | "system" | "critical";
export type EventReportColumn =
  | "occurredAt"
  | "organization"
  | "vehicle"
  | "family"
  | "event"
  | "severity"
  | "detail"
  | "speed"
  | "threshold"
  | "actual"
  | "address"
  | "location"
  | "receivedAt";

/** GET [/admin]/reports/events/options */
export interface EventReportOptions {
  templates: Array<{ key: StandardEventReportKey; label: string; description: string }>;
  families: Array<{
    family: EventFamily;
    label: string;
    events: Array<{ code: string; label: string; severity: EventSeverity }>;
  }>;
  severities: Array<{ value: EventSeverity; label: string }>;
  columns: Array<{ value: EventReportColumn; label: string }>;
  defaultColumns: EventReportColumn[];
  formats: EventReportFormat[];
  maxDays: number;
  maxVehicles: number;
}

/** Corps de `preview` et `export`. Jours AAAA-MM-JJ, bornes incluses. */
export interface EventReportRequest {
  kind: EventReportKind;
  template?: StandardEventReportKey;
  from: string;
  to: string;
  format?: EventReportFormat;
  types?: string[];
  families?: EventFamily[];
  severities?: EventSeverity[];
  vehicleIds?: string[];
  columns?: EventReportColumn[];
  /** SuperAdmin seulement : absent = toutes les organisations. */
  organizationId?: string;
}

export interface EventReportTotals {
  total: number;
  byFamily: Record<EventFamily, number>;
  bySeverity: Record<EventSeverity, number>;
}

/** POST [/admin]/reports/events/preview */
export interface EventReportPreview {
  title: string;
  filterLines: string[];
  columns: Array<{ key: EventReportColumn; label: string }>;
  rows: string[][];
  totals: EventReportTotals;
  maxRows: Record<EventReportFormat, number>;
}

/** Résultat d'un export, une fois le fichier téléchargé. */
export interface EventReportDownload {
  fileName: string;
  rows: number;
  total: number;
}

export const EVENT_REPORT_FORMAT_LABELS: Record<EventReportFormat, string> = {
  xlsx: "Excel",
  pdf: "PDF",
};
