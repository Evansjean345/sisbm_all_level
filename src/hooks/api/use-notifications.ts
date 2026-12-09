"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/hooks/api/query-keys";
import { notificationService } from "@/services/notification.service";
import type {
  AlertChannel,
  EmailHistoryParams,
  SendEmailPayload,
  SmsHistoryParams,
  SmsTopUpPayload,
  UpdateAlertChannelPayload,
} from "@/types/notification";

/** Solde SMS : relu toutes les minutes (il baisse à chaque SMS envoyé). */
export function useSmsBalance() {
  return useQuery({
    queryKey: queryKeys.notifications.smsBalance,
    queryFn: () => notificationService.smsBalance(),
    refetchInterval: 60_000,
  });
}

/** SMS envoyés : relus toutes les minutes (codes et alertes partent en continu). */
export function useSmsHistory(params: SmsHistoryParams = {}) {
  return useQuery({
    queryKey: queryKeys.notifications.smsHistory(params),
    queryFn: () => notificationService.smsHistory(params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}

export function useSmsTopUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SmsTopUpPayload) => notificationService.smsTopUp(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.smsBalance });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.channels });
    },
  });
}

/** Expéditeurs Brevo : changent rarement. */
export function useEmailSenders() {
  return useQuery({
    queryKey: queryKeys.notifications.emailSenders,
    queryFn: () => notificationService.emailSenders(),
    staleTime: 5 * 60_000,
  });
}

export function useSendEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SendEmailPayload) => notificationService.sendEmail(payload),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.emailHistoryAll }),
  });
}

export function useEmailHistory(params: EmailHistoryParams = {}) {
  return useQuery({
    queryKey: queryKeys.notifications.emailHistory(params),
    queryFn: () => notificationService.emailHistory(params),
    placeholderData: keepPreviousData,
  });
}

export function useAlertChannels() {
  return useQuery({
    queryKey: queryKeys.notifications.channels,
    queryFn: () => notificationService.channels(),
  });
}

export function useUpdateAlertChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ channel, payload }: { channel: AlertChannel; payload: UpdateAlertChannelPayload }) =>
      notificationService.updateChannel(channel, payload),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.channels }),
  });
}

export function useTestAlertChannel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ channel, to }: { channel: AlertChannel; to?: string }) =>
      notificationService.testChannel(channel, to),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.emailHistoryAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.smsBalance });
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.smsHistoryAll });
    },
  });
}
