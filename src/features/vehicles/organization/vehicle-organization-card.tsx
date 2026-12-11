"use client";

import { useState } from "react";

import Link from "next/link";

import { ArrowRightLeft, Building2 } from "lucide-react";

import { useOptionalAccess } from "@/components/providers/access-provider";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VehicleMoveDialog } from "@/features/vehicles/organization/vehicle-move-dialog";
import { useOrganizationLabel } from "@/hooks/api/use-organizations";
import type { VehicleDetail } from "@/types/vehicle";

/**
 * ORGANISATION du véhicule, et son DÉPLACEMENT vers une autre (comme pour un
 * conducteur). Réservé à l'exploitant : l'API `/admin/*` refuse les autres.
 * Un véhicule a toujours une organisation : pas de retour au vivier.
 */
export function VehicleOrganizationCard({ vehicle }: { vehicle: VehicleDetail }) {
  const [open, setOpen] = useState(false);
  const isPlatform = useOptionalAccess()?.isPlatform ?? true;
  const organization = useOrganizationLabel(vehicle.organizationId, vehicle.organization);

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Organisation</CardTitle>
        <CardDescription>Client propriétaire du véhicule et de son tracker.</CardDescription>
        {isPlatform ? (
          <CardAction>
            <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
              <ArrowRightLeft data-icon="inline-start" />
              Déplacer
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
            <Building2 className="size-5" />
          </div>
          <div className="flex min-w-0 flex-col">
            {isPlatform ? (
              <Link
                href={`/dashboard/entreprises/${vehicle.organizationId}`}
                prefetch={false}
                className="truncate font-medium text-sm hover:underline"
              >
                {organization?.name ?? "Organisation"}
              </Link>
            ) : (
              <span className="truncate font-medium text-sm">{organization?.name ?? "Organisation"}</span>
            )}
            <span className="truncate font-mono text-muted-foreground text-xs">
              {organization?.code ?? vehicle.organizationId}
            </span>
          </div>
        </div>
      </CardContent>

      <VehicleMoveDialog
        vehicle={vehicle}
        currentOrganizationName={organization?.name}
        open={open}
        onOpenChange={setOpen}
      />
    </Card>
  );
}
