import { IncidentDetail } from "../_components/incident-detail";

/** Fiche d'un dossier d'incident : résumé, actions, alertes associées, suivi. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IncidentDetail id={id} />;
}
