import { SpaceIncidentDeclaration } from "../../_components/space-incident-declaration";
import { SpaceIncidents } from "../../_components/space-incidents";

/** Incidents de l'organisation : déclaration pour le compte du client, puis tous ses dossiers. */
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="flex flex-col gap-8">
      <SpaceIncidentDeclaration organizationId={id} />
      <section
        className="flex flex-col gap-4"
        aria-labelledby="space-incidents-title"
      >
        <div className="flex flex-col gap-1">
          <h2
            id="space-incidents-title"
            className="font-semibold text-xl tracking-tight"
          >
            Tous les dossiers du client
          </h2>
          <p className="text-muted-foreground text-sm">
            Déclarations, dossiers ouverts automatiquement par les événements et
            dossiers ouverts par l’exploitant.
          </p>
        </div>
        <SpaceIncidents organizationId={id} />
      </section>
    </div>
  );
}
