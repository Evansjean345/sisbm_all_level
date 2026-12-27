import type { StatusTone } from "@/components/status-badge";

import type { EventType, NotificationChannel, Severity } from "./alerting";

/** Organisation propriétaire, telle que l'API la joint. */
export interface OrganizationRef {
  id: string;
  name: string;
  code: string;
}

/**
 * Rubriques opérationnelles du client (plateforme Client, ouvertes aussi depuis la fiche client
 * du SuperAdmin) : zones géographiques, contrôle de vitesse, moteur de règles.
 * Entités du modèle de données : Geofence, GeofenceAssignment, SpeedPolicy, Rule, RuleCondition,
 * RuleAction.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export type GeofenceShape = "circle" | "polygon";

export interface Geofence {
  id: string;
  organizationId: string;
  organization: OrganizationRef;
  name: string;
  description: string | null;
  shape: GeofenceShape;
  /** Cercle. */
  center: LatLng | null;
  radiusM: number | null;
  /** Polygone (3 sommets minimum). */
  points: LatLng[];
  /** Une seule sorte de zone, surveillée à l'entrée et à la sortie (plus d'autorisée / interdite). */
  kind: "zone";
  alertOnEntry: boolean;
  alertOnExit: boolean;
  /** GeofenceAssignment : véhicules surveillés (vide = tous ceux du client). */
  vehicleIds: string[];
  color: string;
  active: boolean;
  updatedAt: string;
}

export type GeofencePayload = Omit<Geofence, "id" | "organization" | "updatedAt">;

/**
 * Site (point d'intérêt) : un point placé sur la carte, surveillé à l'entrée et à la sortie dans un
 * rayon de détection (100 m par défaut) — règles « entrée de site » / « sortie de site ».
 */
export interface Site {
  id: string;
  organizationId: string;
  organization: OrganizationRef;
  name: string;
  description: string | null;
  position: LatLng;
  radiusM: number;
  color: string;
  active: boolean;
  updatedAt: string;
}

export interface SitePayload {
  organizationId: string;
  name: string;
  description: string | null;
  /** Absent tant que le point n'est pas placé : l'API refuse l'enregistrement. */
  position: LatLng | null;
  active: boolean;
}

/** Portée d'une politique : la plus précise l'emporte (véhicule > zone > globale) — à valider (§15). */
export type SpeedScope = "global" | "zone" | "vehicle";

export interface SpeedPolicy {
  id: string;
  organizationId: string;
  organization: OrganizationRef;
  name: string;
  scope: SpeedScope;
  zoneId: string | null;
  vehicleIds: string[];
  limitKph: number;
  /** Tolérance avant alerte (km/h au-dessus de la limite). */
  toleranceKph: number;
  /** Durée minimale de dépassement avant alerte (secondes). */
  minDurationSeconds: number;
  severity: Severity;
  /** Bridage actif : nécessite un boîtier compatible (§III.6). */
  limiterEnabled: boolean;
  active: boolean;
  updatedAt: string;
}

export type SpeedPolicyPayload = Omit<SpeedPolicy, "id" | "organization" | "updatedAt">;

export const RULE_FIELDS = [
  "speed",
  "speed_policy",
  "zone",
  "time",
  "duration",
  "schedule",
  "ignition",
  "vehicle",
  "site",
  "parking_duration",
] as const;
export type RuleField = (typeof RULE_FIELDS)[number];

/**
 * Les 7 règles du moteur (même liste que l'API, `RULE_TRIGGERS`), dans l'ordre d'affichage :
 * vitesse de conduite, sortie / entrée de zone, entrée / sortie de site, circulation hors horaire,
 * temps de stationnement.
 */
export const RULE_TRIGGERS = [
  "overspeed",
  "geofence_exit",
  "geofence_entry",
  "site_entry",
  "site_exit",
  "schedule_violation",
  "parking_duration",
] as const satisfies readonly EventType[];
export type RuleTrigger = (typeof RULE_TRIGGERS)[number];

export function isRuleTrigger(event: EventType): event is RuleTrigger {
  return (RULE_TRIGGERS as readonly EventType[]).includes(event);
}

/**
 * Limitation générale de vitesse (km/h). N'est plus la valeur de la règle
 * « vitesse de conduite » : elle compare la vitesse à la limite d'une
 * politique du Contrôle de vitesse (migration 043).
 */
export const GENERAL_SPEED_LIMIT_KPH = 90;

/** Bornes d'un temps de stationnement (minutes). */
export const PARKING_DURATION_MIN_MINUTES = 1;
export const PARKING_DURATION_MAX_MINUTES = 10_080;

/** Only expose configured resources that can actually trigger the selected event. */
const EVENT_RULE_FIELDS: Partial<Record<EventType, readonly RuleField[]>> = {
  overspeed: ["speed_policy"],
  geofence_exit: ["zone"],
  geofence_entry: ["zone"],
  site_entry: ["site"],
  site_exit: ["site"],
  schedule_violation: ["schedule"],
  parking_duration: ["parking_duration"],
};

export function getRuleFieldsForEvent(event: EventType): RuleField[] {
  return [...(EVENT_RULE_FIELDS[event] ?? [])];
}

export const RULE_OPERATORS = ["gt", "gte", "lt", "eq", "neq", "in", "outside"] as const;
export type RuleOperator = (typeof RULE_OPERATORS)[number];

export const RULE_OPERATORS_BY_FIELD: Record<RuleField, readonly RuleOperator[]> = {
  speed: ["gt", "lt", "eq", "neq"],
  /**
   * Vitesse de conduite supérieure à / égale à la limite de la politique
   * choisie dans « Contrôle de vitesse » : une condition par opérateur.
   */
  speed_policy: ["gt", "eq"],
  /** Zone : position du véhicule — à l'intérieur (entrée) / à l'extérieur (sortie) de la zone sélectionnée. */
  zone: ["in", "outside"],
  time: ["in", "outside"],
  duration: ["gt", "lt", "eq", "neq"],
  schedule: ["eq", "neq"],
  ignition: ["eq", "neq"],
  vehicle: ["eq", "neq"],
  /** Site : toujours « égal à » le site choisi. */
  site: ["eq"],
  parking_duration: ["eq", "lt", "gt"],
};

/** Condition de chacune des 7 règles : champ comparé et opérateurs autorisés (API, `RULE_CONDITIONS`). */
export const RULE_CONDITIONS: Record<RuleTrigger, { field: RuleField; operators: readonly RuleOperator[] }> = {
  overspeed: { field: "speed_policy", operators: ["gt", "eq"] },
  /** Sortie de zone : le véhicule sort, il est « à l'extérieur de » la zone sélectionnée. */
  geofence_exit: { field: "zone", operators: ["outside"] },
  /** Entrée de zone : le véhicule entre, il est « à l'intérieur de » la zone sélectionnée. */
  geofence_entry: { field: "zone", operators: ["in"] },
  site_entry: { field: "site", operators: ["eq"] },
  site_exit: { field: "site", operators: ["eq"] },
  schedule_violation: { field: "schedule", operators: ["eq", "neq"] },
  parking_duration: { field: "parking_duration", operators: ["eq", "lt", "gt"] },
};

export const DEFAULT_RULE_OPERATOR_BY_FIELD: Record<RuleField, RuleOperator> = {
  speed: "gt",
  speed_policy: "gt",
  zone: "in",
  time: "outside",
  duration: "gt",
  schedule: "eq",
  ignition: "eq",
  vehicle: "eq",
  site: "eq",
  parking_duration: "gt",
};

/** Opérateurs d'une condition : ceux de la règle pour les 7 règles, sinon ceux du champ. */
export function getRuleOperatorsForField(field: RuleField, trigger?: EventType): readonly RuleOperator[] {
  if (trigger && isRuleTrigger(trigger) && RULE_CONDITIONS[trigger].field === field) {
    return RULE_CONDITIONS[trigger].operators;
  }
  return RULE_OPERATORS_BY_FIELD[field];
}

export interface RuleCondition {
  id: string;
  field: RuleField;
  operator: RuleOperator;
  value: string;
  /** One condition may match any selected geofence (OR), currently used for geofence exits. */
  values?: string[];
  valueLabel?: string;
  valueLabels?: string[];
  target?: RuleConditionTarget;
}

export type RuleConditionTarget =
  | { type: "all" }
  | { type: "vehicle"; id: string; label?: string }
  | { type: "fleet"; id: string; label?: string };

/** Events hidden from rule forms; their notification channel is always push. */
export const RULE_PUSH_ONLY_EVENT_TYPES: readonly EventType[] = [
  "towing",
  "sos",
  "jamming",
  "engine_stop",
  "harsh_driving",
  "tamper",
  "disconnection",
];

/** Déclencheurs proposés par le formulaire : les 7 règles. */
export const RULE_FORM_EVENT_TYPES: readonly RuleTrigger[] = RULE_TRIGGERS;

export function isRulePushOnlyEvent(event: EventType): boolean {
  return RULE_PUSH_ONLY_EVENT_TYPES.includes(event);
}

export function getRuleNotificationChannels(
  event: EventType,
  channels: readonly NotificationChannel[] = [],
): NotificationChannel[] {
  if (isRulePushOnlyEvent(event)) return ["push"];
  return [
    ...new Set<NotificationChannel>([
      "push",
      ...channels.filter((channel) => channel === "sms" || channel === "email"),
    ]),
  ];
}

export const RULE_ACTION_TYPES = ["alert", "notify", "incident", "command"] as const;
export type RuleActionType = (typeof RULE_ACTION_TYPES)[number];

/** Actions qu'une règle peut créer : envoyer une notification ou couper le moteur (API, `RULE_ENGINE_ACTION_TYPES`). */
export const RULE_FORM_ACTION_TYPES = ["notify", "command"] as const satisfies readonly RuleActionType[];

export interface RuleAction {
  id: string;
  type: RuleActionType;
  /** Gravité (alert), configuration (notify), file (incident), commande (command). */
  value: string;
  channels?: NotificationChannel[];
}

export interface Rule {
  id: string;
  organizationId: string;
  organization: OrganizationRef;
  name: string;
  description: string | null;
  trigger: EventType;
  /** Toutes les conditions sont combinées en ET, sauf les zones d'une même sortie combinées en OU. */
  conditions: RuleCondition[];
  actions: RuleAction[];
  severity: Severity;
  active: boolean;
  triggerCount: number;
  lastTriggeredAt: string | null;
  updatedAt: string;
}

export type RulePayload = Omit<Rule, "id" | "organization" | "updatedAt" | "triggerCount" | "lastTriggeredAt">;

// ── Exécution des règles (migration 042) ──────────────────────────────────────

/** Statut d'un déclenchement : `running` = une coupure attend l'arrêt du véhicule. */
export const RULE_EXECUTION_STATUSES = ["running", "succeeded", "partial", "failed"] as const;
export type RuleExecutionStatus = (typeof RULE_EXECUTION_STATUSES)[number];

export const ruleExecutionStatusMeta: Record<RuleExecutionStatus, { label: string; tone: StatusTone }> = {
  running: { label: "Coupure en attente", tone: "warning" },
  succeeded: { label: "Exécutée", tone: "success" },
  partial: { label: "Partielle", tone: "orange" },
  failed: { label: "Échec", tone: "danger" },
};

/** Coupure moteur demandée par une règle : envoyée seulement à l'arrêt (garde-fou de vitesse). */
export type RuleCutStatus = "waiting" | "issued" | "failed" | "expired" | "cancelled";

export const ruleCutStatusMeta: Record<RuleCutStatus, { label: string; tone: StatusTone }> = {
  waiting: { label: "Attend l'arrêt", tone: "warning" },
  issued: { label: "Envoyée", tone: "success" },
  failed: { label: "Refusée", tone: "danger" },
  expired: { label: "Expirée", tone: "neutral" },
  cancelled: { label: "Annulée", tone: "neutral" },
};

export type RuleActionResult =
  | {
      type: "notify";
      status: "queued" | "sent" | "failed" | "skipped";
      channels: NotificationChannel[];
      sent?: Partial<Record<NotificationChannel, number>>;
      failed?: number;
      note?: string;
    }
  | {
      type: "cut";
      status: RuleCutStatus;
      cutId?: string;
      commandId?: string | null;
      errorCode?: string | null;
      errorMessage?: string | null;
      note?: string | null;
    }
  | { type: "ignored"; status: "skipped"; action: string };

/** GET [/admin]/rules/executions — un déclenchement d'une règle. */
export interface RuleExecution {
  id: string;
  /** Référence de l'alerte de conduite (`AL-2026-0412`), reprise dans l'e-mail et le SMS. */
  reference?: string;
  rule: { id: string; name: string; trigger: EventType; severity: Severity };
  organization: OrganizationRef;
  vehicle: { id: string; registration: string } | null;
  status: RuleExecutionStatus;
  startedAt: string;
  finishedAt: string | null;
  context: {
    eventCode: string;
    eventLabel: string;
    detail: string | null;
    occurredAt: string;
    speedKph: number | null;
    location: { lat: number; lng: number } | null;
    stoppedMinutes?: number;
  };
  actions: RuleActionResult[];
  cut: {
    id: string;
    status: RuleCutStatus;
    attempts: number;
    lastErrorCode: string | null;
    lastErrorMessage: string | null;
    note: string | null;
    expiresAt: string;
    resolvedAt: string | null;
    commandId: string | null;
    /** `acknowledged` : coupure confirmée par le boîtier. */
    commandStatus: string | null;
  } | null;
  notifications: { channel: NotificationChannel | string; status: string; count: number }[];
}

export interface RuleExecutionParams {
  organizationId?: string;
  ruleId?: string;
  vehicleId?: string;
  status?: RuleExecutionStatus;
  from?: string;
  to?: string;
  page?: number;
  perPage?: number;
}

export interface RuleExecutionPage {
  data: RuleExecution[];
  meta: { total: number; page: number; perPage: number; counts: Record<RuleExecutionStatus, number> };
}
