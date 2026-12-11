"use client";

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
import type { Offer } from "@/types/offer";

import { SPACE_TABS } from "../../space_clients/_components/space-tabs";
import { clientFeatureKeys } from "./offer-utils";

/**
 * Vue comparative en lecture seule des fonctionnalités incluses par offre.
 * Les changements se font dans le formulaire de modification de l'offre.
 */
export function FeatureMatrix({ offers }: { offers: Offer[] }) {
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
                <TableRow key={tab.featureKey}>
                  <TableCell className="font-medium">{tab.label}</TableCell>
                  {offers.map((offer) => {
                    const included = clientFeatureKeys(offer).includes(
                      tab.featureKey,
                    );
                    return (
                      <TableCell key={offer.id} className="text-center">
                        <span
                          className={`mx-auto inline-flex size-8 items-center justify-center rounded-full ${
                            included
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground/50"
                          }`}
                          role="img"
                          aria-label={`${tab.label} : ${included ? "incluse" : "non incluse"} dans l'offre ${offer.name}`}
                        >
                          {included ? (
                            <Check aria-hidden="true" className="size-4" />
                          ) : (
                            <Minus aria-hidden="true" className="size-4" />
                          )}
                        </span>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
