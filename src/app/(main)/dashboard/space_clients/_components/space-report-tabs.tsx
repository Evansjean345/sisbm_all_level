"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomEventReport } from "@/features/reports/custom-event-report";
import { StandardEventReports } from "@/features/reports/standard-event-reports";

import { SpaceReports } from "./space-reports";

/**
 * Onglet « Rapports » de l'espace d'un client (module « rapports » de son
 * offre) : activité des trajets, puis export des événements du client en
 * rapport standard ou personnalisé (Excel / PDF), limité à ce client.
 */
export function SpaceReportTabs({ organizationId }: { organizationId: string }) {
  return (
    <Tabs defaultValue="activite" className="gap-4">
      <TabsList>
        <TabsTrigger value="activite">Activité des trajets</TabsTrigger>
        <TabsTrigger value="standard">Rapport standard</TabsTrigger>
        <TabsTrigger value="personnalise">Rapport personnalisé</TabsTrigger>
      </TabsList>
      <TabsContent value="activite">
        <SpaceReports organizationId={organizationId} />
      </TabsContent>
      <TabsContent value="standard">
        <StandardEventReports organizationId={organizationId} />
      </TabsContent>
      <TabsContent value="personnalise">
        <CustomEventReport organizationId={organizationId} />
      </TabsContent>
    </Tabs>
  );
}
