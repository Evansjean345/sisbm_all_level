"use client";

import { Fragment } from "react";

import { Check, Minus } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useOfferFeatures } from "@/hooks/api/use-offers";
import type { Offer } from "@/types/offer";

/** Pastille incluse / non incluse d'une cellule de la matrice. */
function Inclusion({
  included,
  label,
  small = false,
}: {
  included: boolean;
  label: string;
  small?: boolean;
}) {
  return (
    <span
      className={`mx-auto inline-flex ${small ? "size-6" : "size-8"} items-center justify-center rounded-full ${
        included
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "text-muted-foreground/50"
      }`}
      role="img"
      aria-label={`${label} : ${included ? "incluse" : "non incluse"}`}
    >
      {included ? (
        <Check aria-hidden="true" className={small ? "size-3.5" : "size-4"} />
      ) : (
        <Minus aria-hidden="true" className={small ? "size-3.5" : "size-4"} />
      )}
    </span>
  );
}

/**
 * Vue comparative en lecture seule des fonctionnalités incluses par offre :
 * chaque fonctionnalité de la table `features`, puis ses `sub_features`
 * (catalogue `/admin/offers/features`, dans l'ordre des ids). Une
 * fonctionnalité affiche « 1/2 » quand l'offre n'en contient qu'une partie.
 * Les changements se font dans le formulaire de modification de l'offre.
 */
export function FeatureMatrix({ offers }: { offers: Offer[] }) {
  const catalogue = useOfferFeatures();
  const features = (catalogue.data ?? []).filter((f) => f.subFeatures.length > 0);

  const featureCell = (offer: Offer, keys: string[], label: string) => {
    const count = keys.filter((k) => offer.featureKeys.includes(k)).length;
    if (count > 0 && count < keys.length) {
      return (
        <span className="text-muted-foreground text-xs tabular-nums">
          <span aria-hidden="true">
            {count}/{keys.length}
          </span>
          <span className="sr-only">
            {`${label} dans l'offre ${offer.name} : ${count} sur ${keys.length}`}
          </span>
        </span>
      );
    }
    return (
      <Inclusion
        included={count === keys.length}
        label={`${label} dans l'offre ${offer.name}`}
      />
    );
  };

  const subRows = (rows: Offer["features"][number]["subFeatures"]) =>
    rows.map((sub) => (
      <TableRow key={sub.key}>
        <TableCell className="pl-10! text-muted-foreground text-sm">
          {sub.label}
        </TableCell>
        {offers.map((offer) => (
          <TableCell key={offer.id} className="py-1 text-center">
            <Inclusion
              small
              included={offer.featureKeys.includes(sub.key)}
              label={`${sub.label} dans l'offre ${offer.name}`}
            />
          </TableCell>
        ))}
      </TableRow>
    ));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Matrice des fonctionnalités</CardTitle>
        <CardDescription>
          Vue comparative en lecture seule. Pour changer les fonctionnalités,
          modifiez l’offre concernée ; la matrice reflète les changements après
          leur enregistrement.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 px-0">
        <div className="flex flex-wrap gap-x-4 gap-y-2 px-4 text-muted-foreground text-xs">
          <span className="inline-flex items-center gap-1.5">
            <Check
              aria-hidden="true"
              className="size-4 text-emerald-600 dark:text-emerald-400"
            />
            Incluse
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Minus aria-hidden="true" className="size-4" />
            Non incluse
          </span>
        </div>
        <div className="overflow-x-auto">
          <Table className="**:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-64">Fonctionnalité</TableHead>
                {offers.map((offer) => (
                  <TableHead key={offer.id} className="min-w-36 text-center">
                    {offer.name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {features.map((feature) => {
                const keys = feature.subFeatures.map((sub) => sub.key);
                return (
                  <Fragment key={feature.id}>
                    <TableRow>
                      <TableCell className="font-medium">{feature.name}</TableCell>
                      {offers.map((offer) => (
                        <TableCell key={offer.id} className="text-center">
                          {featureCell(offer, keys, feature.name)}
                        </TableCell>
                      ))}
                    </TableRow>
                    {subRows(feature.subFeatures)}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
