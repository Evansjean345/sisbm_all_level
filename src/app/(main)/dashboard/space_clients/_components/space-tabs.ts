import {
  CalendarClock,
  Contact,
  FileText,
  Gauge,
  LayoutGrid,
  type LucideIcon,
  MapPinned,
  TriangleAlert,
  Workflow,
} from "lucide-react";

import type { ClientFeatureKey, ClientSpaceCounts } from "@/types/client-space";

/** Une rubrique de l'espace client = un segment d'URL sous /dashboard/space_clients/[id]. */
export interface SpaceTab {
  /** Segment d'URL ("" : tableau de bord). */
  segment: string;
  /** Clé stable utilisée par les offres et les droits d'accès. */
  featureKey: ClientFeatureKey;
  label: string;
  icon: LucideIcon;
  /** Compteur affiché en pastille (résumé de l'espace). */
  count?: (counts: ClientSpaceCounts) => number;
  /** Pastille d'alerte plutôt que neutre. */
  alert?: boolean;
}

export const SPACE_TABS: readonly SpaceTab[] = [
  {
    segment: "",
    featureKey: "dashboard",
    label: "Tableau de bord",
    icon: LayoutGrid,
  },
  {
    segment: "horaires",
    featureKey: "horaires",
    label: "Gestion des horaires",
    icon: CalendarClock,
  },
  {
    segment: "zones",
    featureKey: "zones",
    label: "Zones géographiques",
    icon: MapPinned,
  },
  {
    segment: "vitesse",
    featureKey: "vitesse",
    label: "Contrôle de vitesse",
    icon: Gauge,
  },
  // Pastille : coupures moteur demandées par une règle et en attente de l'arrêt du véhicule.
  {
    segment: "regles",
    featureKey: "regles",
    label: "Moteur de règles",
    icon: Workflow,
    count: (c) => c.waitingRuleCuts,
    alert: true,
  },
  {
    segment: "conducteurs",
    featureKey: "conducteurs",
    label: "Conducteurs",
    icon: Contact,
  },
  {
    segment: "rapports",
    featureKey: "rapports",
    label: "Rapports",
    icon: FileText,
  },
  {
    segment: "incidents",
    featureKey: "incidents",
    label: "Déclaration de constat",
    icon: TriangleAlert,
    count: (c) => c.openIncidents,
    alert: true,
  },
];

export const spaceHref = (organizationId: string, segment = "") =>
  `/dashboard/space_clients/${organizationId}${segment ? `/${segment}` : ""}`;
