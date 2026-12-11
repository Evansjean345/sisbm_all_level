"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/hooks/api/query-keys";
import { vehicleService } from "@/services/vehicle.service";
import type { CreateVehiclePayload, UpdateVehiclePayload, VehicleListParams } from "@/types/vehicle";

export function useVehicles(params: VehicleListParams = {}, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.vehicles.list(params),
    queryFn: () => vehicleService.list(params),
    enabled: options.enabled ?? true,
    placeholderData: keepPreviousData,
  });
}

export function useVehicle(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.vehicles.detail(id ?? ""),
    queryFn: () => vehicleService.get(id as string),
    enabled: Boolean(id),
    // La dernière position vieillit vite : rafraîchissement toutes les 30 s.
    refetchInterval: 30_000,
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateVehiclePayload) => vehicleService.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all }),
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateVehiclePayload }) => vehicleService.update(id, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all }),
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => vehicleService.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.vehicles.all }),
  });
}

/**
 * Effets d'un transfert du véhicule vers `organizationId` (aperçu, sans rien
 * modifier). Toujours relu : une commande peut démarrer entre deux ouvertures.
 */
export function useVehicleTransferPreview(id: string, organizationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.vehicles.transferPreview(id, organizationId ?? ""),
    queryFn: () => vehicleService.previewOrganization(id, organizationId as string),
    enabled: Boolean(organizationId),
    staleTime: 0,
    gcTime: 0,
  });
}

/**
 * DÉPLACE un véhicule vers une autre organisation. Rafraîchit tout ce qui en
 * dépend : véhicules, conducteurs détachés, boîtiers, carte temps réel.
 */
export function useAssignVehicleOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, organizationId }: { id: string; organizationId: string }) =>
      vehicleService.assignOrganization(id, organizationId),
    onSuccess: () =>
      Promise.all(
        [queryKeys.vehicles.all, queryKeys.drivers.all, queryKeys.devices.all, ["fleet"] as const].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}
