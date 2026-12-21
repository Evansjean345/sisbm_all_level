"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/hooks/api/query-keys";
import { driverPerformanceService } from "@/services/driver-performance.service";
import type {
  CreateDriverAssignmentPayload,
  DriverAssignmentListParams,
  DriverPeriodParams,
  DriverScorePoints,
  UpdateDriverAssignmentPayload,
} from "@/types/driver-performance";

/**
 * Affectations datées, activité et score des conducteurs (migration 052).
 * Une affectation change le véhicule actuel d'un conducteur et l'attribution
 * de ses trajets : toutes les requêtes « drivers » sont relues.
 */
function useInvalidateDrivers() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: queryKeys.drivers.all });
}

export function useDriverAssignments(params: DriverAssignmentListParams = {}) {
  return useQuery({
    queryKey: queryKeys.drivers.assignments(params),
    queryFn: () => driverPerformanceService.assignments(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreateDriverAssignment() {
  const invalidate = useInvalidateDrivers();
  return useMutation({
    mutationFn: (payload: CreateDriverAssignmentPayload) => driverPerformanceService.createAssignment(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateDriverAssignment() {
  const invalidate = useInvalidateDrivers();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateDriverAssignmentPayload }) =>
      driverPerformanceService.updateAssignment(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteDriverAssignment() {
  const invalidate = useInvalidateDrivers();
  return useMutation({
    mutationFn: (id: string) => driverPerformanceService.removeAssignment(id),
    onSuccess: invalidate,
  });
}

export function useDriverActivity(driverId: string | undefined, params: Omit<DriverPeriodParams, "organizationId">) {
  return useQuery({
    queryKey: queryKeys.drivers.activity(driverId ?? "", params),
    queryFn: () => driverPerformanceService.activity(driverId as string, params),
    enabled: Boolean(driverId),
    placeholderData: keepPreviousData,
  });
}

export function useDriverMonthlyScores(driverId: string | undefined, months = 6) {
  return useQuery({
    queryKey: queryKeys.drivers.monthly(driverId ?? "", months),
    queryFn: () => driverPerformanceService.monthly(driverId as string, months),
    enabled: Boolean(driverId),
  });
}

export function useDriverRanking(params: DriverPeriodParams = {}) {
  return useQuery({
    queryKey: queryKeys.drivers.ranking(params),
    queryFn: () => driverPerformanceService.ranking(params),
    placeholderData: keepPreviousData,
  });
}

export function useDriverScoreRules() {
  return useQuery({ queryKey: queryKeys.drivers.scoreRules, queryFn: () => driverPerformanceService.rules() });
}

/** Barème global : réservé à l'administration de la plateforme. */
export function useUpdateDriverScoreRules() {
  const invalidate = useInvalidateDrivers();
  return useMutation({
    mutationFn: (points: Partial<DriverScorePoints>) => driverPerformanceService.updateRules(points),
    onSuccess: invalidate,
  });
}
