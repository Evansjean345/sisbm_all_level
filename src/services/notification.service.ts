import { adminPath, api } from "@/lib/axios";
import type { ApiResponse } from "@/types/api";
import type {
  AlertChannel,
  AlertChannelSetting,
  EmailHistory,
  EmailHistoryParams,
  EmailSenders,
  SendEmailPayload,
  SendEmailResult,
  SmsBalance,
  SmsHistory,
  SmsHistoryParams,
  SmsTopUpPayload,
  SmsTopUpResult,
  TestAlertChannelResult,
  UpdateAlertChannelPayload,
} from "@/types/notification";

/** SMS (Twilio), e-mail (Brevo) et canaux des alertes — routes plateforme `/admin/*`. */
export const notificationService = {
  /** GET /admin/sms — SMS envoyés (`notifications`, canal `sms`). */
  async smsHistory(params: SmsHistoryParams = {}): Promise<SmsHistory> {
    const { data } = await api.get<SmsHistory>(adminPath("/sms"), { params });
    return data;
  },

  /** GET /admin/sms/balance */
  async smsBalance(): Promise<SmsBalance> {
    const { data } = await api.get<ApiResponse<SmsBalance>>(adminPath("/sms/balance"));
    return data.data;
  },

  /** POST /admin/sms/topup — { credits, reference?, note? } */
  async smsTopUp(payload: SmsTopUpPayload): Promise<SmsTopUpResult> {
    const { data } = await api.post<ApiResponse<SmsTopUpResult>>(adminPath("/sms/topup"), payload);
    return data.data;
  },

  /** GET /admin/emails/senders */
  async emailSenders(): Promise<EmailSenders> {
    const { data } = await api.get<ApiResponse<EmailSenders>>(adminPath("/emails/senders"));
    return data.data;
  },

  /** POST /admin/emails/send — message, ou rapport avec pièces jointes (`report: true`). */
  async sendEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
    // Pièces jointes en base64 : un envoi peut être long.
    const { data } = await api.post<ApiResponse<SendEmailResult>>(adminPath("/emails/send"), payload, {
      timeout: 120_000,
    });
    return data.data;
  },

  /** GET /admin/emails?organizationId=&status=&templateCode=&search=&from=&to=&page=&perPage= */
  async emailHistory(params: EmailHistoryParams = {}): Promise<EmailHistory> {
    const { data } = await api.get<EmailHistory>(adminPath("/emails"), { params });
    return data;
  },

  /** GET /admin/notifications/channels */
  async channels(): Promise<AlertChannelSetting[]> {
    const { data } = await api.get<ApiResponse<AlertChannelSetting[]>>(adminPath("/notifications/channels"));
    return data.data;
  },

  /** PUT /admin/notifications/channels/:channel */
  async updateChannel(channel: AlertChannel, payload: UpdateAlertChannelPayload): Promise<AlertChannelSetting> {
    const { data } = await api.put<ApiResponse<AlertChannelSetting>>(
      adminPath(`/notifications/channels/${channel}`),
      payload,
    );
    return data.data;
  },

  /** POST /admin/notifications/channels/:channel/test — { to? } */
  async testChannel(channel: AlertChannel, to?: string): Promise<TestAlertChannelResult> {
    const { data } = await api.post<ApiResponse<TestAlertChannelResult>>(
      adminPath(`/notifications/channels/${channel}/test`),
      to ? { to } : {},
    );
    return data.data;
  },
};
