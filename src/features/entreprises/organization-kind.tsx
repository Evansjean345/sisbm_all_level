"use client";

import { StatusBadge, type StatusTone } from "@/components/status-badge";
import { useOrganizations } from "@/hooks/api/use-organizations";
import type { Organization, OrganizationKind } from "@/types/organization";

/** Libellés des types d'organisation (migration 040 de l'API). */
export const ORGANIZATION_KIND_LABELS: Record<OrganizationKind, string> = {
  platform: "Plateforme SISBM",
  distributor: "Distributeur",
  end_client: "Client final",
};

const KIND_TONES: Record<OrganizationKind, StatusTone> = {
  platform: "neutral",
  distributor: "info",
  end_client: "success",
};

/** Type d'une organisation : `end_client` quand l'API ne le précise pas (anciennes données). */
export function kindOf(organization: Pick<Organization, "kind">): OrganizationKind {
  return organization.kind ?? "end_client";
}

export function OrganizationKindBadge({ kind }: { kind: OrganizationKind }) {
  return <StatusBadge tone={KIND_TONES[kind]}>{ORGANIZATION_KIND_LABELS[kind]}</StatusBadge>;
}

/**
 * Lien d'une organisation avec la distribution :
 *   - client final : son distributeur, ou « Client direct SISBM » ;
 *   - distributeur : son nombre de clients finaux.
 */
export function organizationLinkLabel(organization: Organization): string {
  const kind = kindOf(organization);
  if (kind === "distributor") {
    const n = organization.endClientsCount ?? 0;
    return n === 0 ? "Aucun client final" : `${n} client${n > 1 ? "s" : ""} final${n > 1 ? "s" : ""}`;
  }
  if (kind === "end_client") {
    return organization.distributor ? `Via ${organization.distributor.name}` : "Client direct SISBM";
  }
  return "—";
}

/** Distributeurs actifs, pour les listes de choix (rattachement d'un client final, filtre). */
export function useDistributors() {
  const query = useOrganizations({ kind: "distributor", isActive: true, perPage: 100 });
  return { ...query, distributors: query.data?.data ?? [] };
}
