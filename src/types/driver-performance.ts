import type { OrganizationSummary } from "@/types/admin";

/**
 * Affectations datées, activité et score de conduite des conducteurs
 * (migration 052).
 *
 * Une affectation lie un conducteur à un véhicule pour une période (bornes
 * incluses). Elle est `principal` (sans fin possible) ou `temporary` (fin
 * obligatoire). Deux affectations ne se chevauchent jamais sur un même
 * véhicule : chaque trajet et chaque événement appartient à un seul conducteur.
 */

export const DRIVER_ASSIGNMENT_KINDS = ["principal", "temporary"] as const;
export type DriverAssignmentKind = (typeof DRIVER_ASSIGNMENT_KINDS)[number];

export const driverAssignmentKindLabels: Record<DriverAssignmentKind, string> = {
  principal: "Principale",
  temporary: "Temporaire",
};

export const DRIVER_ASSIGNMENT_STATES = ["current", "upcoming", "ended"] as const;
export type DriverAssignmentState = (typeof DRIVER_ASSIGNMENT_STATES)[number];

export const driverAssignmentStateMeta: Record<
  DriverAssignmentState,
  { label: string; tone: "success" | "info" | "neutral" }
> = {
  current: { label: "En cours", tone: "success" },
  upcoming: { label: "À venir", tone: "info" },
  ended: { label: "Terminée", tone: "neutral" },
};

export interface DriverAssignment {
  id: string;
  kind: DriverAssignmentKind;
  /** `AAAA-MM-JJ`, inclus */
  startsOn: string;
  /** `AAAA-MM-JJ`, inclus ; `null` = sans fin */
  endsOn: string | null;
  state: DriverAssignmentState;
  driver: {
    id: string;
    fullName: string;
    employeeCode: string | null;
    photoUrl: string | null;
    organizationId: string | null;
  };
  vehicle: { id: string; registration: string; label: string | null; organizationId: string };
  createdAt: string;
  /** Routes `/admin/*` seulement. */
  organization?: OrganizationSummary | null;
}

export interface DriverAssignmentSummary {
  current: number;
  upcoming: number;
  ended: number;
  /** Conducteurs actifs sans affectation en cours aujourd'hui. */
  driversWithoutVehicle: number;
}

export interface DriverAssignmentList {
  data: DriverAssignment[];
  meta: { total: number; perPage: number; currentPage: number; lastPage: number; summary: DriverAssignmentSummary };
}

export interface DriverAssignmentListParams {
  organizationId?: string;
  driverId?: string;
  vehicleId?: string;
  state?: DriverAssignmentState;
  page?: number;
  perPage?: number;
}

export interface CreateDriverAssignmentPayload {
  driverId: string;
  vehicleId: string;
  kind: DriverAssignmentKind;
  startsOn: string;
  endsOn?: string | null;
}

export interface UpdateDriverAssignmentPayload {
  kind?: DriverAssignmentKind;
  startsOn?: string;
  endsOn?: string | null;
}

// ---------------------------------------------------------------------------
//  Score de conduite
// ---------------------------------------------------------------------------

export const DRIVER_SCORE_CRITERIA = [
  "trip",
  "overspeed",
  "stop",
  "parking_hour",
  "parking_prolonged",
  "schedule_violation",
  "distance_100km",
  "geofence_entry",
  "geofence_exit",
  "geofence_hour",
  "site_entry",
  "site_exit",
] as const;
export type DriverScoreCriterion = (typeof DRIVER_SCORE_CRITERIA)[number];
export type DriverScorePoints = Record<DriverScoreCriterion, number>;

export interface DriverScoreRules {
  points: DriverScorePoints;
  updatedAt: string | null;
  groups: Array<{
    key: string;
    label: string;
    criteria: Array<{ criterion: DriverScoreCriterion; label: string; unit: string }>;
  }>;
}

export interface DriverActivityMetrics {
  trips: number;
  distanceMeters: number;
  drivingSeconds: number;
  stops: number;
  parkingSeconds: number;
  overspeed: number;
  parkingProlonged: number;
  scheduleViolations: number;
  geofenceEntries: number;
  geofenceExits: number;
  geofenceSeconds: number;
  siteEntries: number;
  siteExits: number;
}

export interface DriverScoreLine {
  criterion: DriverScoreCriterion;
  quantity: number;
  points: number;
  total: number;
}

export interface DriverTrip {
  id: string;
  vehicleId: string;
  registration: string;
  startedAt: string;
  endedAt: string | null;
  startAddress: string | null;
  endAddress: string | null;
  distanceKm: number;
  durationSeconds: number;
  maxSpeedKph: number | null;
}

export const DRIVER_EVENT_TYPES = [
  "overspeed",
  "parking_duration",
  "schedule_violation",
  "geofence_entry",
  "geofence_exit",
  "site_entry",
  "site_exit",
] as const;
export type DriverEventType = (typeof DRIVER_EVENT_TYPES)[number];

export const driverEventLabels: Record<DriverEventType, string> = {
  overspeed: "Excès de vitesse",
  parking_duration: "Stationnement prolongé",
  schedule_violation: "Conduite hors horaires",
  geofence_entry: "Entrée de zone",
  geofence_exit: "Sortie de zone",
  site_entry: "Point d'intérêt atteint",
  site_exit: "Sortie d'un point d'intérêt",
};

export interface DriverEvent {
  id: string;
  eventType: DriverEventType;
  severity: "info" | "warning" | "critical";
  occurredAt: string;
  vehicleId: string;
  registration: string;
  geofenceName: string | null;
  /** Adresse lisible du lieu (géocodage), `null` tant qu'elle n'est pas connue. */
  address: string | null;
  speedKph: number | null;
  thresholdValue: number | null;
  actualValue: number | null;
}

export interface DriverActivity {
  driverId: string;
  from: string;
  to: string;
  metrics: DriverActivityMetrics;
  /** 0–100 ; `null` sans activité sur la période. */
  score: number | null;
  pointsTotal: number;
  lines: DriverScoreLine[];
  trips: DriverTrip[];
  events: DriverEvent[];
}

export interface DriverMonthlyScore {
  /** `AAAA-MM` */
  month: string;
  from: string;
  to: string;
  score: number | null;
  pointsTotal: number;
  metrics: DriverActivityMetrics;
}

export interface DriverRankingRow {
  rank: number | null;
  score: number | null;
  pointsTotal: number;
  metrics: DriverActivityMetrics;
  driver: {
    id: string;
    fullName: string;
    employeeCode: string | null;
    photoUrl: string | null;
    status: string;
    organizationId: string | null;
    organization?: OrganizationSummary | null;
  };
}

export interface DriverRanking {
  from: string;
  to: string;
  drivers: DriverRankingRow[];
}

/** Période : `AAAA-MM-JJ`, bornes incluses (défaut API : 30 derniers jours). */
export interface DriverPeriodParams {
  organizationId?: string;
  from?: string;
  to?: string;
}
