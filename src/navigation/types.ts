import type { LucideIcon } from "lucide-react";

/**
 * Types de la navigation latérale de cette application.
 * Les entrées du menu sont dans `src/navigation/sidebar-items.ts`.
 */
export type NavBadge = "new" | "soon";

export interface NavSubItem {
  id: string;
  title: string;
  url: string;
  /**
   * Habilitation requise pour afficher l'entrée (`ressource:action`, `*` pour
   * le seul super administrateur). Masquer n'est pas autoriser : l'API refuse
   * de toute façon.
   */
  permission?: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

interface NavItemBase {
  id: string;
  title: string;
  /** Habilitation requise (voir `NavSubItem.permission`). */
  permission?: string;
  icon?: LucideIcon;
  badge?: NavBadge;
  disabled?: boolean;
  newTab?: boolean;
}

export interface NavMainLinkItem extends NavItemBase {
  url: string;
  subItems?: never;
}

export interface NavMainParentItem extends NavItemBase {
  subItems: NavSubItem[];
}

export type NavMainItem = NavMainLinkItem | NavMainParentItem;

/**
 * Entrées visibles pour un compte : chaque entrée dont l'habilitation n'est
 * pas couverte disparaît, et un menu parent sans sous-entrée visible aussi.
 */
export function visibleNav(groups: readonly NavGroup[], can: (permission: string) => boolean): NavGroup[] {
  const ok = (permission?: string) => !permission || can(permission);
  return groups
    .map((g) => ({
      ...g,
      items: g.items.flatMap((item): NavMainItem[] => {
        if (!ok(item.permission)) return [];
        if (!item.subItems) return [item];
        const subItems = item.subItems.filter((s) => ok(s.permission));
        return subItems.length > 0 ? [{ ...item, subItems }] : [];
      }),
    }))
    .filter((g) => g.items.length > 0);
}

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}
