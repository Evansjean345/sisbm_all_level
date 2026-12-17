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
import type { Offer, SubFeature } from "@/types/offer";

import { SPACE_TABS } from "../../space_clients/_components/space-tabs";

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
 * chaque rubrique de l'Espace client, puis ses sous-fonctionnalités (catalogue
 * `/admin/offers/features`, champ `module`). Les sous-fonctionnalités hors
 * modules (alertes, support) ne sont listées que si une offre en contient.
 * Les changements se font dans le formulaire de modification de l'offre.
 */
export function FeatureMatrix({ offers }: { offers: Offer[] }) {
  const catalogue = useOfferFeatures();
  const subFeatures = (catalogue.data ?? []).flatMap((f) => f.subFeatures);
  const others = subFeatures.filter(
    (s) => s.module === null && offers.some((o) => o.featureKeys.includes(s.key)),
  );

  const subRows = (rows: SubFeature[]) =>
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
              {SPACE_TABS.map((tab) => (
                <Fragment key={tab.featureKey}>
                  <TableRow>
                    <TableCell className="font-medium">{tab.label}</TableCell>
                    {offers.map((offer) => (
                      <TableCell key={offer.id} className="text-center">
                        <Inclusion
                          included={offer.clientModules.includes(tab.featureKey)}
                          label={`${tab.label} dans l'offre ${offer.name}`}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                  {subRows(subFeatures.filter((s) => s.module === tab.featureKey))}
                </Fragment>
              ))}
              {others.length > 0 ? (
                <>
                  <TableRow>
                    <TableCell
                      className="font-medium"
                      colSpan={offers.length + 1}
                    >
                      Autres (hors rubriques)
                    </TableCell>
                  </TableRow>
                  {subRows(others)}
                </>
              ) : null}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
