import { formatNumber } from "@/lib/format";
import type { ClientFeatureKey } from "@/types/client-space";
import { type Offer, offerPeriodicityMeta } from "@/types/offer";

import { SPACE_TABS } from "../../space_clients/_components/space-tabs";

const LEGACY_FEATURE_TERMS: Record<string, string[]> = {
  dashboard: ["dashboard", "supervision", "fleet", "vehicule"],
  horaires: ["horaire", "schedule", "clock"],
  zones: ["zone", "geofence"],
  vitesse: ["vitesse", "speed"],
  regles: ["regle", "rule"],
  conducteurs: ["conducteur", "driver"],
  rapports: ["rapport", "report"],
  incidents: ["incident", "constat"],
};

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function featureKeyFromLegacyText(value: string): ClientFeatureKey | undefined {
  const text = normalizeText(value);
  return SPACE_TABS.find((tab) =>
    LEGACY_FEATURE_TERMS[tab.featureKey].some((term) => text.includes(term)),
  )?.featureKey;
}

/**
 * Converts the old granular catalogue keys to their corresponding client
 * module while editing existing offers.
 */
export function clientFeatureKeys(
  offer: Pick<Offer, "featureKeys" | "features">,
): string[] {
  const isClientFeatureKey = (key: string): key is ClientFeatureKey =>
    SPACE_TABS.some((tab) => tab.featureKey === key);
  const selected = new Set(offer.featureKeys.filter(isClientFeatureKey));
  const selectedLegacyKeys = new Set(offer.featureKeys);

  for (const feature of offer.features) {
    const selectedSubFeatures = feature.subFeatures.filter((subFeature) =>
      selectedLegacyKeys.has(subFeature.key),
    );
    if (selectedSubFeatures.length === 0) continue;

    const tabKey = featureKeyFromLegacyText(
      [
        feature.name,
        ...selectedSubFeatures.flatMap(({ key, label, path }) => [
          key,
          label,
          path,
        ]),
      ].join(" "),
    );
    if (tabKey) selected.add(tabKey);
  }

  for (const key of offer.featureKeys) {
    const tabKey = featureKeyFromLegacyText(key);
    if (tabKey) selected.add(tabKey);
  }

  return SPACE_TABS.filter((tab) => selected.has(tab.featureKey)).map(
    (tab) => tab.featureKey,
  );
}

/** « 15 000 XOF / mois » */
export function formatOfferPrice(
  offer: Pick<Offer, "price" | "currency" | "periodicity">,
): string {
  return `${formatNumber(offer.price, 2)} ${offer.currency} / ${offerPeriodicityMeta[offer.periodicity]?.short ?? offer.periodicity}`;
}

/** `null` = illimité. */
export function formatLimit(value: number | null, unit: string): string {
  return value === null ? "Illimité" : `${formatNumber(value)} ${unit}`;
}

/** Pied de carte : date de commercialisation. */
export function launchLabel(
  offer: Pick<Offer, "status" | "launchedOn">,
  format: (d: string) => string,
): string {
  if (!offer.launchedOn) return "Non commercialisée";
  return `${offer.status === "active" ? "Depuis le" : "Lancement le"} ${format(offer.launchedOn)}`;
}
