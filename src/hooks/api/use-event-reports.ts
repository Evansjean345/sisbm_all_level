"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import { eventReportService } from "@/services/event-report.service";
import type { EventReportRequest } from "@/types/event-report";

/** Modèles, catalogue des événements, colonnes, formats et limites (référentiel fixe). */
export function useEventReportOptions() {
  return useQuery({
    queryKey: ["reports", "events", "options"] as const,
    queryFn: () => eventReportService.options(),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Aperçu (volumes + premières lignes) : recalculé à chaque changement de filtre. */
export function useEventReportPreview(request: EventReportRequest | null) {
  return useQuery({
    queryKey: ["reports", "events", "preview", request] as const,
    queryFn: () => eventReportService.preview(request as EventReportRequest),
    enabled: request !== null,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Export Excel ou PDF (téléchargement du fichier). */
export function useExportEventReport() {
  return useMutation({
    mutationFn: (request: EventReportRequest) => eventReportService.export(request),
  });
}
