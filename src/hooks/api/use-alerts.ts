"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/hooks/api/query-keys";
import { alertService } from "@/services/alert.service";
import type { AlertListParams, ChangeAlertStatusPayload, EventListParams } from "@/types/alert";

export function useAlerts(params: AlertListParams = {}, enabled = true) {
  return useQuery({
    queryKey: queryKeys.alerts.list(params),
    queryFn: () => alertService.list(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAlert(id: string | null) {
  return useQuery({
    queryKey: queryKeys.alerts.detail(id ?? ""),
    queryFn: () => alertService.get(id ?? ""),
    enabled: Boolean(id),
  });
}

/** Journal des événements (ex. : ceux absorbés par les alertes d'un dossier, `incidentId`). */
export function useEvents(params: EventListParams = {}, enabled = true) {
  return useQuery({
    queryKey: queryKeys.alerts.events(params),
    queryFn: () => alertService.events(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Le catalogue est figé côté API : une lecture par session suffit. */
export function useEventCatalogue() {
  return useQuery({
    queryKey: queryKeys.alerts.catalogue,
    queryFn: () => alertService.catalogue(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useChangeAlertStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ChangeAlertStatusPayload }) =>
      alertService.changeStatus(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.alerts.all });
    },
  });
}

/**
 * Compteur de l'en-tête : les dernières alertes NOUVELLES et les compteurs par
 * statut (`meta.counts`, indépendants du filtre). Relu toutes les 30 secondes
 * et au retour sur l'onglet.
 */
export function useAlertCounter(enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.alerts.all, "counter"] as const,
    queryFn: () => alertService.list({ status: "new", perPage: 6 }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    enabled,
  });
}
