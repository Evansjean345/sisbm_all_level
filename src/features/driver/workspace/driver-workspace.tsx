"use client";

import type { ReactNode } from "react";

import { useRouter } from "next/navigation";

import { Activity, CarFront, Gauge, UsersRound } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type DriverWorkspaceView = "list" | "assignments" | "activity" | "performance";

const VIEWS: Array<{ value: DriverWorkspaceView; label: string; href: string; icon: typeof UsersRound }> = [
  { value: "list", label: "Conducteurs", href: "/dashboard/driver", icon: UsersRound },
  { value: "assignments", label: "Affectations", href: "/dashboard/driver/assignments", icon: CarFront },
  { value: "activity", label: "Activité & événements", href: "/dashboard/driver/activity", icon: Activity },
  { value: "performance", label: "Performance", href: "/dashboard/driver/performance", icon: Gauge },
];

/**
 * Gestion des conducteurs : en-tête commun et onglets (une route par onglet),
 * même structure que la maquette du panel conducteur.
 */
export function DriverWorkspace({
  view,
  actions,
  children,
}: {
  view: DriverWorkspaceView;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gestion des conducteurs"
        description="Profils, affectations datées, activité de conduite et performance des conducteurs."
        actions={actions}
      />
      <Tabs
        value={view}
        onValueChange={(value) => {
          const next = VIEWS.find((item) => item.value === value);
          if (next) router.push(next.href, { scroll: false });
        }}
      >
        <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4">
          {VIEWS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value} className="h-auto min-w-0 gap-2 whitespace-normal px-2 py-2">
              <Icon data-icon="inline-start" />
              <span>{label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {children}
    </div>
  );
}
