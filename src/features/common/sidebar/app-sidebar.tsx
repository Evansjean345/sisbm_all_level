"use client";

import { useMemo } from "react";

import Link from "next/link";

import { useShallow } from "zustand/react/shallow";

import { useAccess } from "@/components/providers/access-provider";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { NavMain } from "@/features/common/sidebar/nav-main";
import { NavUser } from "@/features/common/sidebar/nav-user";
import { type NavGroup, visibleNav } from "@/navigation/types";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

/** Barre latérale : chaque application lui passe SES entrées de menu (`items`). */
export function AppSidebar({ items, ...props }: React.ComponentProps<typeof Sidebar> & { items: readonly NavGroup[] }) {
  const { meta, can } = useAccess();
  // Rôles personnalisés : seules les rubriques couvertes par les habilitations du compte.
  const visibles = useMemo(() => visibleNav(items, can), [items, can]);
  const { sidebarVariant, sidebarCollapsible, isSynced } = usePreferencesStore(
    useShallow((s) => ({
      sidebarVariant: s.values.sidebar_variant,
      sidebarCollapsible: s.values.sidebar_collapsible,
      isSynced: s.isSynced,
    })),
  );

  const variant = isSynced ? sidebarVariant : props.variant;
  const collapsible = isSynced ? sidebarCollapsible : props.collapsible;

  return (
    <Sidebar {...props} variant={variant} collapsible={collapsible}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <Link prefetch={false} href={meta.home}>
              {collapsible && variant ? (
                <div className="flex items-center justify-start gap-4 w-full">
                  <div className="text-[#F8FAFC] text-xl font-extrabold">SISBM CORE</div>
                  <div className="flex justify-evenly items-center p-1 border border-[#10B981] w-12 h-4 rounded-2xl">
                    <div className="rounded-full h-1 w-1 bg-[#10B981] animate-ping" />
                    <div className="text-[10px] text-[#10B981] font-extrabold">live</div>
                  </div>
                </div>
              ) : null}
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={visibles} />
      </SidebarContent>
      <SidebarFooter>
        {/*<SupportCard /> */}
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
