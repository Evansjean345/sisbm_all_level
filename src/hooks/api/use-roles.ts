"use client";

import { useMemo } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/hooks/api/query-keys";
import { roleService } from "@/services/role.service";
import type { Role, RolePayload } from "@/types/role";

/** GET /roles — exige `user:read` : `enabled = false` pour un compte sans accès aux utilisateurs. */
export function useRoles(enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.all,
    queryFn: roleService.list,
    staleTime: 10 * 60_000,
    enabled,
    retry: false,
  });
}

/** Dictionnaire roleId → rôle, pratique pour afficher le nom d'un rôle dans une table. */
export function useRolesMap(): Map<string, Role> {
  const { data } = useRoles();
  return useMemo(() => new Map((data ?? []).map((role) => [role.id, role])), [data]);
}

/** Catalogue des permissions CRUD des rôles personnalisés. */
export function usePermissionCatalog(enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.catalog,
    queryFn: roleService.catalog,
    staleTime: 60 * 60_000,
    enabled,
    retry: false,
  });
}

/** Rôles d'une organisation (système + personnalisés), avec comptes et droits de modification. */
export function useManagedRoles(organizationId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.roles.managed(organizationId),
    queryFn: () => roleService.managed(organizationId),
    enabled,
    retry: false,
  });
}

/** Rôles modifiés : listes de gestion, rôles attribuables des formulaires de compte. */
function useInvalidateRoles() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
    void queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all });
  };
}

export function useCreateRole() {
  const invalidate = useInvalidateRoles();
  return useMutation({
    mutationFn: (payload: RolePayload & { organizationId?: string }) => roleService.create(payload),
    onSuccess: invalidate,
  });
}

export function useUpdateRole() {
  const invalidate = useInvalidateRoles();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<RolePayload> }) => roleService.update(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeleteRole() {
  const invalidate = useInvalidateRoles();
  return useMutation({
    mutationFn: (id: string) => roleService.remove(id),
    onSuccess: invalidate,
  });
}
