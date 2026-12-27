import type { ActivityParams, AdminCommandListParams, AdminStatsParams } from "@/types/admin";
import type { AlertListParams, EventListParams } from "@/types/alert";
import type { AuditLogListParams } from "@/types/audit";
import type { TripReportParams } from "@/types/client-space";
import type { DeviceListParams } from "@/types/device";
import type { DriverListParams } from "@/types/driver";
import type { DriverAssignmentListParams, DriverPeriodParams } from "@/types/driver-performance";
import type { GroupKind, GroupListParams } from "@/types/group";
import type { IncidentListParams } from "@/types/incident";
import type { EmailHistoryParams, SmsHistoryParams } from "@/types/notification";
import type { OfferListParams } from "@/types/offer";
import type { OrganizationListParams } from "@/types/organization";
import type { ScheduleHistoryParams, ScheduleListParams } from "@/types/schedule";
import type { SubscriptionListParams } from "@/types/subscription";
import type { UserListParams } from "@/types/user";
import type { VehicleListParams } from "@/types/vehicle";

/** Clés React Query centralisées : une invalidation = un préfixe. */
export const queryKeys = {
  /** Tableau de bord admin (/api/v1/admin/*) : invalider `admin.all` rafraîchit tous les compteurs. */
  admin: {
    all: ["admin"] as const,
    overview: ["admin", "overview"] as const,
    organizationOverview: ["admin", "organization-overview"] as const,
    activity: (params: ActivityParams) => ["admin", "activity", params] as const,
    organizationsStats: ["admin", "organizations", "stats"] as const,
    usersStats: (params: AdminStatsParams) => ["admin", "users", "stats", params] as const,
    vehiclesStats: (params: AdminStatsParams) => ["admin", "vehicles", "stats", params] as const,
    devicesStats: (params: AdminStatsParams) => ["admin", "devices", "stats", params] as const,
    commandsStats: (params: AdminStatsParams) => ["admin", "commands", "stats", params] as const,
    commands: (params: AdminCommandListParams) => ["admin", "commands", "list", params] as const,
  },
  auth: {
    me: ["auth", "me"] as const,
  },
  /** Organisation du compte connecté (GET /organization). */
  organization: {
    current: ["organization", "current"] as const,
  },
  /** Carte temps réel d'une organisation (GET /fleet/live). */
  fleet: {
    live: (params: { vehicleGroupId?: string }) => ["fleet", "live", params] as const,
  },
  roles: {
    all: ["roles"] as const,
    catalog: ["roles", "catalog"] as const,
    managed: (organizationId: string | undefined) => ["roles", "managed", organizationId ?? null] as const,
  },
  users: {
    all: ["users"] as const,
    list: (params: UserListParams) => ["users", "list", params] as const,
    detail: (id: string) => ["users", "detail", id] as const,
  },
  vehicles: {
    all: ["vehicles"] as const,
    list: (params: VehicleListParams) => ["vehicles", "list", params] as const,
    detail: (id: string) => ["vehicles", "detail", id] as const,
    transferPreview: (id: string, organizationId: string) =>
      ["vehicles", "transfer-preview", id, organizationId] as const,
  },
  devices: {
    all: ["devices"] as const,
    list: (params: DeviceListParams) => ["devices", "list", params] as const,
    detail: (id: string) => ["devices", "detail", id] as const,
    diagnostic: (id: string) => ["devices", "diagnostic", id] as const,
    telemetry: (id: string) => ["devices", "telemetry", id] as const,
    logs: (id: string, count: number) => ["devices", "logs", id, count] as const,
  },
  commands: {
    all: (deviceId: string) => ["commands", deviceId] as const,
    history: (deviceId: string) => ["commands", deviceId, "history"] as const,
    catalog: (deviceId: string) => ["commands", deviceId, "catalog"] as const,
    flespiCatalog: (deviceId: string) => ["commands", deviceId, "flespi-catalog"] as const,
  },
  organizations: {
    all: ["organizations"] as const,
    list: (params: OrganizationListParams) => ["organizations", "list", params] as const,
    detail: (id: string) => ["organizations", "detail", id] as const,
    roles: (id: string) => ["organizations", "roles", id] as const,
    users: (id: string, params: UserListParams) => ["organizations", "users", id, params] as const,
  },
  /** Calendriers d'utilisation : invalider `schedules.all` rafraîchit aussi les états planifiés. */
  schedules: {
    all: ["schedules"] as const,
    list: (params: ScheduleListParams) => ["schedules", "list", params] as const,
    detail: (id: string) => ["schedules", "detail", id] as const,
    preview: (id: string, at: string | undefined) => ["schedules", "preview", id, at ?? "now"] as const,
    vehicleStatus: (vehicleId: string) => ["schedules", "vehicle-status", vehicleId] as const,
    ofGroup: (groupId: string) => ["schedules", "group", groupId] as const,
    history: (params: ScheduleHistoryParams) => ["schedules", "history", params] as const,
  },
  drivers: {
    all: ["drivers"] as const,
    list: (params: DriverListParams) => ["drivers", "list", params] as const,
    detail: (id: string) => ["drivers", "detail", id] as const,
    ofVehicle: (vehicleId: string) => ["drivers", "vehicle", vehicleId] as const,
    // Affectations, activité et score (migration 052) : sous « drivers », relus
    // avec les conducteurs (une écriture de véhicule crée ou clôt une affectation).
    assignments: (params: DriverAssignmentListParams) => ["drivers", "assignments", params] as const,
    activity: (id: string, params: DriverPeriodParams) => ["drivers", "activity", id, params] as const,
    monthly: (id: string, months: number) => ["drivers", "monthly", id, months] as const,
    ranking: (params: DriverPeriodParams) => ["drivers", "ranking", params] as const,
    scoreRules: ["drivers", "score-rules"] as const,
  },
  offers: {
    all: ["offers"] as const,
    // Hors du préfixe « offers » : une écriture sur une offre ne relit pas le catalogue.
    features: ["offer-features"] as const,
    list: (params: OfferListParams) => ["offers", "list", params] as const,
  },
  subscriptions: {
    all: ["subscriptions"] as const,
    list: (params: SubscriptionListParams) => ["subscriptions", "list", params] as const,
  },
  /** Une seule entrée pour les trois familles : la clé porte le type de groupe. */
  groups: {
    all: (kind: GroupKind) => ["groups", kind] as const,
    list: (kind: GroupKind, params: GroupListParams) => ["groups", kind, "list", params] as const,
    detail: (kind: GroupKind, id: string) => ["groups", kind, "detail", id] as const,
    members: (kind: GroupKind, id: string) => ["groups", kind, "members", id] as const,
  },
  audit: {
    all: ["audit"] as const,
    list: (params: AuditLogListParams) => ["audit", "list", params] as const,
    actions: (params: Pick<AuditLogListParams, "from" | "to" | "organizationId">) =>
      ["audit", "actions", params] as const,
    organization: (id: string, params: AuditLogListParams) => ["audit", "organization", id, params] as const,
    group: (kind: GroupKind, id: string, params: AuditLogListParams) => ["audit", "group", kind, id, params] as const,
  },
  /** Espace client (SuperAdmin) : résumé d'une organisation et rapport de ses trajets. */
  clientSpace: {
    all: ["client-space"] as const,
    summary: (organizationId: string) => ["client-space", "summary", organizationId] as const,
    tripReport: (params: TripReportParams) => ["client-space", "trip-report", params] as const,
  },
  incidents: {
    all: ["incidents"] as const,
    list: (params: IncidentListParams) => ["incidents", "list", params] as const,
    detail: (id: string) => ["incidents", "detail", id] as const,
    timeline: (id: string) => ["incidents", "timeline", id] as const,
  },
  /** Alertes créées automatiquement par la chaîne événement → alerte → incident. */
  alerts: {
    all: ["alerts"] as const,
    list: (params: AlertListParams) => ["alerts", "list", params] as const,
    detail: (id: string) => ["alerts", "detail", id] as const,
    catalogue: ["alerts", "catalogue"] as const,
    events: (params: EventListParams) => ["alerts", "events", params] as const,
  },
  /** SMS (Twilio), e-mails (Brevo) et canaux des alertes (push, e-mail, SMS). */
  notifications: {
    all: ["notifications"] as const,
    smsBalance: ["notifications", "sms-balance"] as const,
    smsHistoryAll: ["notifications", "sms-history"] as const,
    smsHistory: (params: SmsHistoryParams) => ["notifications", "sms-history", params] as const,
    emailSenders: ["notifications", "email-senders"] as const,
    emailHistoryAll: ["notifications", "email-history"] as const,
    emailHistory: (params: EmailHistoryParams) => ["notifications", "email-history", params] as const,
    channels: ["notifications", "channels"] as const,
  },
  flespi: {
    all: ["flespi"] as const,
    health: ["flespi", "health"] as const,
    channels: ["flespi", "channels"] as const,
    connections: (id: number) => ["flespi", "channels", id, "connections"] as const,
    logs: (id: number, count: number) => ["flespi", "channels", id, "logs", count] as const,
    idents: (id: number) => ["flespi", "channels", id, "idents"] as const,
    deviceTypes: (protocol: string, search?: string) => ["flespi", "device-types", protocol, search ?? ""] as const,
  },
};
