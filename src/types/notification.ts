import type { StatusTone } from "@/components/status-badge";

/**
 * =========================================================================
 *  NOTIFICATIONS — SMS (Twilio), e-mail (Brevo), push (Expo)
 * =========================================================================
 * Routes plateforme : `/admin/sms/*`, `/admin/emails/*`,
 * `/admin/notifications/channels/*` (migration 041).
 */

/* ------------------------------------------------------------------ SMS */

/** GET /admin/sms/balance */
export interface SmsBalance {
  /** Crédits SISBM (`sms_balance`) : ce que la plateforme s'autorise à envoyer. */
  platform: {
    provider: string;
    balanceCredits: number;
    totalSent: number;
    lowBalanceThreshold: number;
    lastTopupAt: string | null;
    isLow: boolean;
    /** Chaque SMS débite le solde ; solde vide = SMS refusé. */
    enforced: boolean;
  };
  /** Compte Twilio : solde en dollars et consommation du mois. */
  provider: {
    name: string;
    configured: boolean;
    balance?: { amount: number; currency: string };
    smsThisMonth?: {
      count: number;
      price: number;
      priceUnit: string;
      startDate: string;
      endDate: string;
      asOf: string;
    };
    /** Twilio injoignable : la page reste lisible. */
    error?: string;
  };
}

/** POST /admin/sms/topup */
export interface SmsTopUpPayload {
  credits: number;
  reference?: string;
  note?: string;
}

export type SmsTopUpResult = Omit<SmsBalance["platform"], "isLow" | "enforced">;

/* ------------------------------------------------------------ SMS envoyés */

/** Modèles connus des SMS (`notifications.template_code`). */
export const smsTemplateLabels: Record<string, string> = {
  "identity.password_reset_code": "Code de réinitialisation",
  "identity.password_changed": "Mot de passe modifié",
  "identity.account_created": "Compte créé",
  "identity.account_suspended": "Compte suspendu",
  "alert.sms": "Alerte",
  "alert.channel_test": "Test de canal",
  "rule.sms": "Règle déclenchée",
};

/** GET /admin/sms — une ligne `notifications` du canal `sms`. */
export interface SmsHistoryEntry {
  id: string;
  organization: { id: string; name: string } | null;
  recipientAddress: string;
  recipientUser: { id: string; fullName: string } | null;
  templateCode: string | null;
  /** Texte envoyé tel que journalisé (codes masqués « ****** »). */
  body: string | null;
  status: EmailStatus;
  attempts: number;
  provider: string | null;
  providerMessageId: string | null;
  segments: number;
  costAmount: number | null;
  currency: string | null;
  errorMessage: string | null;
  incidentId: string | null;
  alertId: string | null;
  queuedAt: string;
  sentAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
}

export type SmsHistoryParams = EmailHistoryParams;

export interface SmsHistory {
  data: SmsHistoryEntry[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    counts: Record<EmailStatus, number>;
    /** Segments facturés (envoyés ou remis) avec les filtres. */
    segments: number;
  };
}

/* ------------------------------------------------------------------ e-mail */

export interface EmailSenderIdentity {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

/** GET /admin/emails/senders */
export interface EmailSenders {
  provider: string;
  defaultSender: { email: string; name: string };
  senders: EmailSenderIdentity[];
}

export interface EmailAttachment {
  name: string;
  contentBase64: string;
}

/** POST /admin/emails/send */
export interface SendEmailPayload {
  /** Client concerné (rapport) ; absent : organisation de l'auteur. */
  organizationId?: string;
  senderEmail: string;
  recipients: Array<{ email: string; name?: string }>;
  subject: string;
  message?: string;
  attachments?: EmailAttachment[];
  /** Rapport PDF / Excel (modèle `admin.report`). */
  report?: boolean;
}

export interface SendEmailResult {
  sent: Array<{ email: string; notificationId: string; providerMessageId: string }>;
  failed: Array<{ email: string; errorCode: string; errorMessage: string }>;
}

export const EMAIL_STATUSES = ["queued", "sending", "sent", "delivered", "failed", "cancelled"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

export const emailStatusMeta: Record<EmailStatus, { label: string; tone: StatusTone }> = {
  queued: { label: "En file", tone: "neutral" },
  sending: { label: "En cours", tone: "info" },
  sent: { label: "Envoyé", tone: "success" },
  delivered: { label: "Remis", tone: "success" },
  failed: { label: "Échec", tone: "danger" },
  cancelled: { label: "Annulé", tone: "neutral" },
};

/** Modèles connus (`notifications.template_code`) — libellés de l'historique. */
export const emailTemplateLabels: Record<string, string> = {
  "admin.message": "Message",
  "admin.report": "Rapport",
  "identity.password_reset_code": "Code de réinitialisation",
  "identity.password_changed": "Mot de passe modifié",
  "identity.account_created": "Compte créé",
  "identity.account_suspended": "Compte suspendu",
  "incident.opened": "Incident ouvert",
  "incident.resolved": "Incident résolu",
  "incident.closed": "Incident clôturé",
  "alert.critical": "Alerte critique",
  "alert.warning": "Alerte (avertissement)",
  "alert.info": "Alerte (information)",
  "alert.channel_test": "Test de canal",
  "billing.subscription_reminder": "Rappel d'échéance",
  "billing.subscription_ended": "Fin de souscription",
  "rule.email": "Règle déclenchée",
};

export interface EmailHistoryEntry {
  id: string;
  organization: { id: string; name: string } | null;
  recipientAddress: string;
  recipientUser: { id: string; fullName: string } | null;
  subject: string | null;
  templateCode: string | null;
  status: EmailStatus;
  provider: string | null;
  providerMessageId: string | null;
  errorMessage: string | null;
  incidentId: string | null;
  alertId: string | null;
  attachments: string[];
  sender: string | null;
  queuedAt: string;
  sentAt: string | null;
  failedAt: string | null;
}

export interface EmailHistoryParams {
  organizationId?: string;
  status?: EmailStatus;
  templateCode?: string;
  search?: string;
  /** AAAA-MM-JJ */
  from?: string;
  to?: string;
  page?: number;
  perPage?: number;
}

/** GET /admin/emails */
export interface EmailHistory {
  data: EmailHistoryEntry[];
  meta: { total: number; page: number; perPage: number; counts: Record<EmailStatus, number> };
}

/* ------------------------------------------------- canaux des alertes (041) */

export const ALERT_CHANNELS = ["push", "email", "sms"] as const;
export type AlertChannel = (typeof ALERT_CHANNELS)[number];

export const CHANNEL_SEVERITIES = ["info", "warning", "critical"] as const;
export type ChannelSeverity = (typeof CHANNEL_SEVERITIES)[number];

export const channelSeverityLabels: Record<ChannelSeverity, string> = {
  info: "Toutes les alertes (information et plus)",
  warning: "Avertissements et critiques",
  critical: "Critiques uniquement",
};

export interface AlertChannelProvider {
  name: "expo" | "brevo" | "twilio";
  /** Passerelle réellement utilisée : `log` = développement, rien n'est envoyé. */
  driver: string;
  configured: boolean;
  /** push */
  registeredDevices?: number;
  /** sms */
  balanceCredits?: number;
  isLow?: boolean;
  /** email */
  sender?: { email: string; name: string };
}

/** GET /admin/notifications/channels — un élément par canal. */
export interface AlertChannelSetting {
  channel: AlertChannel;
  enabled: boolean;
  minSeverity: ChannelSeverity;
  /** E-mails (email) ou numéros E.164 (sms) de l'équipe SISBM ; vide pour push. */
  recipients: string[];
  /** Prévenir aussi l'organisation de l'alerte (contact et comptes propriétaires). */
  notifyOrganization: boolean;
  updatedAt: string;
  updatedBy: string | null;
  provider: AlertChannelProvider;
}

/** PUT /admin/notifications/channels/:channel — champs absents : inchangés. */
export type UpdateAlertChannelPayload = Partial<
  Pick<AlertChannelSetting, "enabled" | "minSeverity" | "recipients" | "notifyOrganization">
>;

/** POST /admin/notifications/channels/:channel/test */
export interface TestAlertChannelResult {
  sent: Array<{ to: string; notificationId: string }>;
  failed: Array<{ to: string; errorCode: string; errorMessage: string }>;
}
