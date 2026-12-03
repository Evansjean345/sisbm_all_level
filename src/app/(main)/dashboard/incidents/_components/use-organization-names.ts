"use client";

import { useMemo } from "react";

import { useOptionalAccess } from "@/components/providers/access-provider";
import { useOrganizationsStats } from "@/hooks/api/use-admin";

export interface OrganizationRef {
  name: string;
  code: string;
}

/**
 * Client d'un dossier. L'API des incidents ne renvoie que `organizationId` :
 * le nom et le code viennent de `/admin/organizations/stats`, déjà en cache
 * sur l'accueil (niveau plateforme uniquement).
 */
export function useOrganizationLookup(): (organizationId: string) => OrganizationRef | undefined {
  const access = useOptionalAccess();
  const platform = access ? access.isPlatform : true;
  const organizations = useOrganizationsStats(platform);
  return useMemo(() => {
    const parId = new Map((organizations.data ?? []).map((o) => [o.id, { name: o.name, code: o.code }] as const));
    return (organizationId: string) =>
      parId.get(organizationId) ??
      (!platform && access?.organizationName ? { name: access.organizationName, code: "" } : undefined);
  }, [organizations.data, platform, access?.organizationName]);
}

/** Nom du client d'un dossier (voir `useOrganizationLookup`). */
export function useOrganizationNames(): (organizationId: string) => string | undefined {
  const lookup = useOrganizationLookup();
  return useMemo(() => (organizationId: string) => lookup(organizationId)?.name, [lookup]);
}
