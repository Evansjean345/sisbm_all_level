"use client";

import { useEffect, useState } from "react";

import Link from "next/link";

import { Ban, Cpu, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { OrganizationSelect } from "@/features/common/organization/organization-select";
import { useAssignVehicleOrganization, useVehicleTransferPreview } from "@/hooks/api/use-vehicles";
import { getErrorMessage } from "@/lib/axios";
import type { Vehicle, VehicleTransferEffects, VehicleTransferPreview } from "@/types/vehicle";

const BLOCKER_LABELS: Record<"command_in_flight" | "registration_taken", string> = {
  command_in_flight: "Une commande est en cours sur ce véhicule ou son tracker : attendez sa fin.",
  registration_taken: "Cette immatriculation existe déjà dans l'organisation choisie.",
};

/** Accord simple : « 1 zone retirée », « 2 zones retirées ». */
function count(n: number, words: string) {
  const s = n > 1 ? "s" : "";
  return `${n} ${words.replaceAll("{s}", s)}`;
}

/** Ce que le véhicule QUITTE (appartient à l'organisation de départ). */
export function transferLeaves(effects: VehicleTransferEffects): string[] {
  const out: string[] = [];
  if (effects.driversDetached) out.push(count(effects.driversDetached, "conducteur{s} détaché{s}"));
  if (effects.vehicleGroupsLeft) out.push(count(effects.vehicleGroupsLeft, "groupe{s} de véhicules quitté{s}"));
  if (effects.subscriptionsLeft) out.push(`sort de ${count(effects.subscriptionsLeft, "souscription{s}")}`);
  if (effects.deviceGroupsLeft) out.push(`le tracker quitte ${count(effects.deviceGroupsLeft, "groupe{s}")}`);
  if (effects.geofencesLeft) out.push(count(effects.geofencesLeft, "zone{s} retirée{s}"));
  if (effects.speedPoliciesLeft) out.push(count(effects.speedPoliciesLeft, "contrôle{s} de vitesse retiré{s}"));
  if (effects.schedulesLeft) out.push(count(effects.schedulesLeft, "plage{s} horaire{s} retirée{s}"));
  if (effects.ruleTargetsLeft) out.push(count(effects.ruleTargetsLeft, "cible{s} de règle retirée{s}"));
  if (effects.pendingCutsCancelled) out.push(count(effects.pendingCutsCancelled, "coupure{s} en attente annulée{s}"));
  if (effects.openTripClosed) out.push("trajet en cours clôturé");
  return out;
}

/**
 * DÉPLACER un véhicule vers une autre organisation (plateforme seulement).
 *
 * L'aperçu de l'API (`/organization/preview`) annonce AVANT confirmation ce
 * que le véhicule emporte (son tracker), ce qu'il quitte et ce qui bloque.
 * L'historique (positions, trajets, alertes, incidents) reste à
 * l'organisation quittée.
 */
export function VehicleMoveDialog({
  vehicle,
  currentOrganizationName,
  open,
  onOpenChange,
}: {
  vehicle: Pick<Vehicle, "id" | "registration" | "organizationId">;
  currentOrganizationName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [target, setTarget] = useState<string | undefined>();
  const assign = useAssignVehicleOrganization();
  const choice = target && target !== vehicle.organizationId ? target : undefined;
  const preview = useVehicleTransferPreview(vehicle.id, open ? choice : undefined);

  useEffect(() => {
    if (open) setTarget(undefined);
  }, [open]);

  const data = preview.data && !preview.data.unchanged ? preview.data : null;
  const blocked = Boolean(data && data.blockers.length > 0);

  function submit() {
    if (!choice) return;
    assign.mutate(
      { id: vehicle.id, organizationId: choice },
      {
        onSuccess: (result) => {
          const effets = result.unchanged ? [] : transferLeaves(result);
          toast.success(`${vehicle.registration} déplacé`, {
            description: [
              result.organization ? `Vers ${result.organization.name}` : null,
              !result.unchanged && result.device ? "tracker transféré" : null,
              ...effets,
            ]
              .filter(Boolean)
              .join(" · "),
          });
          onOpenChange(false);
        },
        onError: (error) => toast.error("Déplacement impossible", { description: getErrorMessage(error) }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !assign.isPending && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Déplacer vers une organisation</DialogTitle>
          <DialogDescription>
            {vehicle.registration}
            {currentOrganizationName ? ` · actuellement chez ${currentOrganizationName}` : ""}
          </DialogDescription>
        </DialogHeader>

        <Field className="gap-1.5">
          <FieldLabel htmlFor="vehicle-target-organization">Organisation d'arrivée</FieldLabel>
          <OrganizationSelect id="vehicle-target-organization" value={target} onChange={setTarget} />
          {target === vehicle.organizationId ? (
            <FieldDescription>Le véhicule appartient déjà à cette organisation.</FieldDescription>
          ) : null}
        </Field>

        {choice ? (
          <TransferPreview
            preview={preview.data}
            pending={preview.isPending}
            error={preview.error}
            sourceOrganizationId={vehicle.organizationId}
          />
        ) : null}

        <DialogFooter>
          <Button variant="outline" disabled={assign.isPending} onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button disabled={!choice || !data || blocked || assign.isPending} onClick={submit}>
            {assign.isPending ? <Spinner data-icon="inline-start" /> : null}
            Déplacer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Effets annoncés par l'aperçu de l'API, ou ce qui bloque le transfert. */
function TransferPreview({
  preview,
  pending,
  error,
  sourceOrganizationId,
}: {
  preview: VehicleTransferPreview | undefined;
  pending: boolean;
  error: Error | null;
  sourceOrganizationId: string;
}) {
  if (pending) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    );
  }
  if (error) {
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>Aperçu indisponible</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    );
  }
  if (!preview || preview.unchanged) return null;

  if (preview.blockers.length > 0) {
    return (
      <Alert variant="destructive">
        <Ban />
        <AlertTitle>Déplacement impossible pour l'instant</AlertTitle>
        <AlertDescription>
          <ul className="list-disc pl-4">
            {preview.blockers.map((b) => (
              <li key={b}>{BLOCKER_LABELS[b]}</li>
            ))}
          </ul>
        </AlertDescription>
      </Alert>
    );
  }

  const leaves = transferLeaves(preview);
  return (
    <div className="flex flex-col gap-3">
      <Alert>
        <Cpu />
        <AlertTitle>Ce qui suit le véhicule</AlertTitle>
        <AlertDescription>
          <ul className="list-disc pl-4">
            <li>
              {preview.device
                ? `Son tracker (${preview.device.imei ? `IMEI ${preview.device.imei}` : "sans IMEI"}) : les positions suivantes arrivent chez l'organisation choisie.`
                : "Aucun tracker monté."}
            </li>
            <li>Sa dernière position et son état en direct.</li>
          </ul>
        </AlertDescription>
      </Alert>
      <Alert>
        <TriangleAlert />
        <AlertTitle>Effets du changement</AlertTitle>
        <AlertDescription>
          <ul className="list-disc pl-4">
            {leaves.map((l) => (
              <li key={l}>{l.charAt(0).toUpperCase() + l.slice(1)}.</li>
            ))}
            <li>L'historique (positions, trajets, alertes, incidents) reste à l'organisation quittée.</li>
            {preview.rulesReferencing.length > 0 ? (
              <li>
                Règles de l'organisation quittée qui visaient ce véhicule, à revoir :{" "}
                {preview.rulesReferencing.map((r, i) => (
                  <span key={r.id}>
                    {i > 0 ? ", " : ""}
                    <Link
                      href={`/dashboard/space_clients/${sourceOrganizationId}/regles`}
                      prefetch={false}
                      className="underline"
                    >
                      {r.name}
                    </Link>
                  </span>
                ))}
                .
              </li>
            ) : null}
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}
