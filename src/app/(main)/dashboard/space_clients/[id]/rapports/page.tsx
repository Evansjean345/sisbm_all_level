import { SpaceReportTabs } from "../../_components/space-report-tabs";

/** Rapports de l'organisation : activité des trajets et export des événements (standard / personnalisé). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SpaceReportTabs organizationId={id} />;
}
