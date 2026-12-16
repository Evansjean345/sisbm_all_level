import { PageHeader } from "@/components/page-header";
import { StandardEventReports } from "@/features/reports/standard-event-reports";

/** Rapports standards : export des événements survenus sur la plateforme, à partir d'un modèle prédéfini. */
export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Rapports standards"
        description="Exportez les événements de la plateforme à partir d'un modèle prédéfini, en Excel ou en PDF."
      />
      <StandardEventReports />
    </div>
  );
}
