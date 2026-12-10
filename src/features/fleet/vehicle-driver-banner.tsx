"use client";

import Link from "next/link";

import { Phone, UserRound } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { DriverAvatar } from "@/features/driver/driver-avatar";
import { useVehicleDrivers } from "@/hooks/api/use-drivers";

/**
 * Conducteur rattaché au véhicule, affiché au-dessus de l'entête du panneau
 * de supervision : photo en cercle (Cloudinary), nom et téléphone.
 *
 * Plusieurs conducteurs peuvent partager un véhicule : le premier (ordre
 * alphabétique de l'API) est mis en avant, les autres sont comptés.
 */
export function VehicleDriverBanner({ vehicleId }: { vehicleId: string }) {
  const drivers = useVehicleDrivers(vehicleId);

  if (drivers.isPending) {
    return (
      <div className="flex items-center gap-3 border-b px-(--card-spacing) pb-(--card-spacing)">
        <Skeleton className="size-11 rounded-full" />
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
    );
  }

  const list = drivers.data ?? [];
  const [driver, ...others] = list;

  if (!driver) {
    return (
      <div className="flex items-center gap-3 border-b px-(--card-spacing) pb-(--card-spacing) text-muted-foreground">
        <span className="flex size-11 items-center justify-center rounded-full border border-dashed">
          <UserRound className="size-5" />
        </span>
        <div className="flex flex-col">
          <span className="text-xs">Conducteur</span>
          <span className="text-sm">{drivers.isError ? "Conducteur indisponible" : "Aucun conducteur rattaché"}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 border-b px-(--card-spacing) pb-(--card-spacing)">
      <DriverAvatar name={driver.fullName} photoUrl={driver.photoUrl} className="size-11 text-sm" />
      <div className="flex min-w-0 flex-col">
        <span className="text-muted-foreground text-xs">
          Conducteur{others.length > 0 ? ` · +${others.length} autre${others.length > 1 ? "s" : ""}` : ""}
        </span>
        <Link
          href={`/dashboard/driver/${driver.id}`}
          prefetch={false}
          className="truncate font-medium text-sm hover:underline"
        >
          {driver.fullName}
        </Link>
        {driver.phone ? (
          <a
            href={`tel:${driver.phone}`}
            className="inline-flex items-center gap-1 text-muted-foreground text-xs hover:underline"
          >
            <Phone className="size-3" />
            {driver.phone}
          </a>
        ) : null}
      </div>
    </div>
  );
}
