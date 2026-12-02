"use client";

import { useMemo } from "react";

import { useOptionalAccess } from "@/components/providers/access-provider";
import { useOrganizationsStats } from "@/hooks/api/use-admin";

/**
 * Nom du client d'un dossier. L'API des incidents ne renvoie que
 * `organizationId` : le nom vient de `/admin/organizations/stats`, déjà en
 * cache sur l'accueil (niveau plateforme uniquement).
 */
export function useOrganizationNames(): (organizationId: string) => string | undefined {
  const access = useOptionalAccess();
  const platform = access ? access.isPlatform : true;
  const organizations = useOrganizationsStats(platform);
  return useMemo(() => {
    const noms = new Map((organizations.data ?? []).map((o) => [o.id, o.name] as const));
    return (organizationId: string) =>
      noms.get(organizationId) ?? (platform ? undefined : (access?.organizationName ?? undefined));
  }, [organizations.data, platform, access?.organizationName]);
}
