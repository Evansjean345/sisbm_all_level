import { PageHeader } from "@/components/page-header";
import { CustomEventReport } from "@/features/reports/custom-event-report";

/** Rapports personnalisés : événements, gravité, véhicules et colonnes au choix. */
export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Rapports personnalisés"
        description="Choisissez les événements, la gravité, les véhicules et les colonnes à exporter, en Excel ou en PDF."
      />
      <CustomEventReport />
    </div>
  );
}
