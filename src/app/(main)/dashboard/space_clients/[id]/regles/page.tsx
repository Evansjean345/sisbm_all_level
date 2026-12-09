import { RulesEngine } from "../../../rules/_components/rules-engine";

/**
 * Moteur de règles de l'organisation : les règles configurées ici s'appliquent
 * aux événements de ses véhicules. `?onglet=declenchements` ouvre l'historique
 * des déclenchements (`&regle=<id>` : d'une seule règle).
 */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ onglet?: string; regle?: string }>;
}) {
  const { id } = await params;
  const { onglet, regle } = await searchParams;
  return (
    <RulesEngine
      organizationId={id}
      initialSection={onglet === "declenchements" ? "executions" : "rules"}
      initialRuleId={regle}
    />
  );
}
