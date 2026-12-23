"use client";

import { type FormEvent, useEffect, useState } from "react";

import Link from "next/link";

import { CalendarClock, CarFront, History, MoreVertical, Pencil, Plus, Trash2, UserRoundX } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { ExportMenu } from "@/components/export-menu";
import { MetricCard, metricGridClass } from "@/components/metric-card";
import { PaginationBar } from "@/components/pagination-bar";
import { useOptionalAccess } from "@/components/providers/access-provider";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrganizationCell, OrganizationFilter } from "@/features/common/organization/organization-select";
import { DriverAvatar } from "@/features/driver/driver-avatar";
import { DriverVehicleSelect } from "@/features/driver/driver-selects";
import { DriverWorkspace } from "@/features/driver/workspace/driver-workspace";
import {
  useCreateDriverAssignment,
  useDeleteDriverAssignment,
  useDriverAssignments,
  useUpdateDriverAssignment,
} from "@/hooks/api/use-driver-performance";
import { useDrivers } from "@/hooks/api/use-drivers";
import { getErrorMessage } from "@/lib/axios";
import { fetchAllPages } from "@/lib/export/table-export";
import { formatDate } from "@/lib/format";
import { driverPerformanceService } from "@/services/driver-performance.service";
import {
  DRIVER_ASSIGNMENT_STATES,
  type DriverAssignment,
  type DriverAssignmentKind,
  type DriverAssignmentState,
  driverAssignmentKindLabels,
  driverAssignmentStateMeta,
} from "@/types/driver-performance";

const ALL = "all";
const todayIso = () => new Date().toISOString().slice(0, 10);

/**
 * Affectations datées des conducteurs : un conducteur est affecté à un
 * véhicule du jour de début au jour de fin (inclus), à titre principal ou
 * temporaire. Un véhicule n'a qu'un conducteur affecté à la fois : l'API
 * refuse un chevauchement (409), la relève se fait d'un jour sur l'autre.
 */
export function DriverAssignments() {
  const access = useOptionalAccess();
  const canWrite = access?.can("vehicle:write") ?? false;
  const isPlatform = access?.isPlatform ?? false;
  const [state, setState] = useState<DriverAssignmentState | typeof ALL>(ALL);
  const [organizationId, setOrganizationId] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [editing, setEditing] = useState<DriverAssignment | "new" | null>(null);
  const [deleting, setDeleting] = useState<DriverAssignment | null>(null);
  const remove = useDeleteDriverAssignment();

  const list = useDriverAssignments({
    page,
    perPage,
    state: state === ALL ? undefined : state,
    organizationId,
  });
  const rows = list.data?.data ?? [];
  const summary = list.data?.meta.summary;

  return (
    <DriverWorkspace
      view="assignments"
      actions={
        canWrite ? (
          <Button onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" />
            Nouvelle affectation
          </Button>
        ) : null
      }
    >
      <div className={metricGridClass}>
        <MetricCard icon={CarFront} label="Affectations en cours" value={summary?.current ?? "—"} hint="Aujourd'hui." />
        <MetricCard
          icon={CalendarClock}
          label="À venir"
          value={summary?.upcoming ?? "—"}
          hint="Affectations planifiées."
        />
        <MetricCard icon={History} label="Historique" value={summary?.ended ?? "—"} hint="Affectations terminées." />
        <MetricCard
          icon={UserRoundX}
          label="Conducteurs sans véhicule"
          value={summary?.driversWithoutVehicle ?? "—"}
          hint="Actifs, sans affectation en cours."
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Affectations et historique</CardTitle>
          <CardDescription>
            Un conducteur peut se succéder à d'autres sur un véhicule, jamais en même temps : l'affectation temporaire a
            toujours une date de fin, la principale peut rester ouverte.
          </CardDescription>
          <CardAction className="flex flex-wrap gap-2">
            {isPlatform ? (
              <OrganizationFilter
                value={organizationId}
                onChange={(o) => {
                  setOrganizationId(o);
                  setPage(1);
                }}
              />
            ) : null}
            <Select
              value={state}
              onValueChange={(v) => {
                setState(v as DriverAssignmentState | typeof ALL);
                setPage(1);
              }}
            >
              <SelectTrigger size="sm" className="w-auto min-w-40" aria-label="Filtrer par état">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                <SelectGroup>
                  <SelectItem value={ALL}>Tous les états</SelectItem>
                  {DRIVER_ASSIGNMENT_STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {driverAssignmentStateMeta[s].label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <ExportMenu<DriverAssignment>
              title="Affectations des conducteurs"
              filename="affectations-conducteurs"
              disabled={rows.length === 0}
              filters={[state === ALL ? "" : `État : ${driverAssignmentStateMeta[state].label}`]}
              getRows={() =>
                fetchAllPages((p, n) =>
                  driverPerformanceService.assignments({
                    state: state === ALL ? undefined : state,
                    organizationId,
                    page: p,
                    perPage: n,
                  }),
                )
              }
              columns={[
                { header: "Conducteur", value: (a) => a.driver.fullName, width: 24 },
                { header: "Matricule", value: (a) => a.driver.employeeCode ?? "", width: 12 },
                { header: "Organisation", value: (a) => a.organization?.name ?? "", width: 22 },
                { header: "Véhicule", value: (a) => a.vehicle.registration, width: 14 },
                { header: "Libellé du véhicule", value: (a) => a.vehicle.label ?? "", width: 18 },
                { header: "Type", value: (a) => driverAssignmentKindLabels[a.kind], width: 14 },
                { header: "Début", value: (a) => a.startsOn, format: "date", width: 12 },
                { header: "Fin", value: (a) => a.endsOn ?? "Sans fin", format: "date", width: 12 },
                { header: "État", value: (a) => driverAssignmentStateMeta[a.state].label, width: 12 },
                { header: "Créée le", value: (a) => a.createdAt, format: "date", width: 12 },
              ]}
            />
          </CardAction>
        </CardHeader>
        <CardContent className="px-0">
          {list.isPending ? (
            <div className="px-4">
              <LoadingRows rows={5} />
            </div>
          ) : list.isError ? (
            <div className="px-4">
              <ErrorState error={list.error} onRetry={() => list.refetch()} />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<CarFront />}
              title="Aucune affectation"
              description="Affectez un conducteur à un véhicule pour suivre son activité et son score."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table className="min-w-[58rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Conducteur</TableHead>
                      {isPlatform ? <TableHead>Organisation</TableHead> : null}
                      <TableHead>Véhicule</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Date de début</TableHead>
                      <TableHead>Date de fin</TableHead>
                      <TableHead>État</TableHead>
                      {canWrite ? <TableHead className="w-12" /> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((a) => {
                      const meta = driverAssignmentStateMeta[a.state];
                      return (
                        <TableRow key={a.id}>
                          <TableCell>
                            <Link
                              href={`/dashboard/driver/${a.driver.id}`}
                              className="flex items-center gap-2 font-medium hover:underline"
                            >
                              <DriverAvatar name={a.driver.fullName} photoUrl={a.driver.photoUrl} size="sm" />
                              <span>
                                {a.driver.fullName}
                                <span className="block font-normal text-muted-foreground text-xs">
                                  {a.driver.employeeCode ?? "—"}
                                </span>
                              </span>
                            </Link>
                          </TableCell>
                          {isPlatform ? (
                            <TableCell>
                              <OrganizationCell organization={a.organization} />
                            </TableCell>
                          ) : null}
                          <TableCell>
                            {a.vehicle.registration}
                            <span className="block text-muted-foreground text-xs">{a.vehicle.label ?? "—"}</span>
                          </TableCell>
                          <TableCell>{driverAssignmentKindLabels[a.kind]}</TableCell>
                          <TableCell>{formatDate(a.startsOn)}</TableCell>
                          <TableCell>{a.endsOn ? formatDate(a.endsOn) : "Sans fin"}</TableCell>
                          <TableCell>
                            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                          </TableCell>
                          {canWrite ? (
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon-sm" aria-label="Actions">
                                    <MoreVertical />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuGroup>
                                    <DropdownMenuItem onSelect={() => setEditing(a)}>
                                      <Pencil />
                                      Modifier les dates
                                    </DropdownMenuItem>
                                  </DropdownMenuGroup>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuGroup>
                                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(a)}>
                                      <Trash2 />
                                      Supprimer
                                    </DropdownMenuItem>
                                  </DropdownMenuGroup>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <PaginationBar
                meta={list.data?.meta}
                perPage={perPage}
                label="affectations"
                onPageChange={setPage}
                onPerPageChange={(n) => {
                  setPerPage(n);
                  setPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      <AssignmentDialog
        open={editing !== null}
        assignment={editing === "new" ? null : editing}
        organizationId={organizationId}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Supprimer cette affectation ?"
        description={
          deleting
            ? `${deleting.driver.fullName} · ${deleting.vehicle.registration} (${formatDate(deleting.startsOn)} → ${
                deleting.endsOn ? formatDate(deleting.endsOn) : "sans fin"
              }). Ses trajets et événements de cette période ne lui seront plus attribués.`
            : undefined
        }
        confirmLabel="Supprimer"
        destructive
        loading={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success("Affectation supprimée");
              setDeleting(null);
            },
            onError: (error) => toast.error("Suppression impossible", { description: getErrorMessage(error) }),
          });
        }}
      />
    </DriverWorkspace>
  );
}

/** Création (conducteur, véhicule, type, période) ou modification (type et période). */
function AssignmentDialog({
  open,
  assignment,
  organizationId,
  onOpenChange,
}: {
  open: boolean;
  assignment: DriverAssignment | null;
  organizationId: string | undefined;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateDriverAssignment();
  const update = useUpdateDriverAssignment();
  const drivers = useDrivers(
    { page: 1, perPage: 100, status: "active", organizationId },
    { enabled: open && !assignment },
  );
  const [driverId, setDriverId] = useState("");
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [kind, setKind] = useState<DriverAssignmentKind>("principal");
  const [startsOn, setStartsOn] = useState(todayIso());
  const [endsOn, setEndsOn] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDriverId(assignment?.driver.id ?? "");
    setVehicleId(assignment?.vehicle.id ?? null);
    setKind(assignment?.kind ?? "principal");
    setStartsOn(assignment?.startsOn ?? todayIso());
    setEndsOn(assignment?.endsOn ?? "");
    setError(null);
  }, [open, assignment]);

  const driverRows = drivers.data?.data ?? [];
  const driver = driverRows.find((d) => d.id === driverId);
  const pending = create.isPending || update.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignment && (!driverId || !vehicleId)) {
      setError("Choisissez un conducteur et un véhicule.");
      return;
    }
    if (kind === "temporary" && !endsOn) {
      setError("Une affectation temporaire doit avoir une date de fin.");
      return;
    }
    if (endsOn && endsOn < startsOn) {
      setError("La date de fin ne peut pas précéder la date de début.");
      return;
    }
    setError(null);
    const onError = (e: unknown) => setError(getErrorMessage(e));
    if (assignment) {
      update.mutate(
        { id: assignment.id, payload: { kind, startsOn, endsOn: endsOn || null } },
        {
          onSuccess: () => {
            toast.success("Affectation modifiée", { description: assignment.driver.fullName });
            onOpenChange(false);
          },
          onError,
        },
      );
      return;
    }
    create.mutate(
      { driverId, vehicleId: vehicleId as string, kind, startsOn, endsOn: endsOn || null },
      {
        onSuccess: (created) => {
          toast.success("Affectation enregistrée", {
            description: `${created.driver.fullName} · ${created.vehicle.registration}`,
          });
          onOpenChange(false);
        },
        onError,
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{assignment ? "Modifier l'affectation" : "Nouvelle affectation"}</DialogTitle>
          <DialogDescription>
            {assignment
              ? `${assignment.driver.fullName} · ${assignment.vehicle.registration}`
              : "Le véhicule doit être libre sur toute la période : un seul conducteur à la fois."}
          </DialogDescription>
        </DialogHeader>

        <form id="driver-assignment-form" onSubmit={submit}>
          <FieldGroup>
            {assignment ? null : (
              <>
                <Field>
                  <FieldLabel htmlFor="assignment-driver">Conducteur</FieldLabel>
                  <Select
                    value={driverId}
                    onValueChange={(v) => {
                      setDriverId(v);
                      setVehicleId(null);
                    }}
                    disabled={drivers.isPending}
                  >
                    <SelectTrigger id="assignment-driver" className="w-full">
                      <SelectValue placeholder="Sélectionner un conducteur" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {driverRows.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.fullName}
                            {d.employeeCode ? ` · ${d.employeeCode}` : ""}
                            {d.organization ? ` · ${d.organization.name}` : ""}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>
                <Field>
                  <FieldLabel htmlFor="assignment-vehicle">Véhicule</FieldLabel>
                  <DriverVehicleSelect
                    id="assignment-vehicle"
                    organizationId={driver?.organizationId ?? null}
                    value={vehicleId}
                    onChange={setVehicleId}
                    disabled={!driverId}
                  />
                  <FieldDescription>Véhicules de l'organisation du conducteur.</FieldDescription>
                </Field>
              </>
            )}
            <Field>
              <FieldLabel htmlFor="assignment-kind">Type d'affectation</FieldLabel>
              <Select value={kind} onValueChange={(v) => setKind(v as DriverAssignmentKind)}>
                <SelectTrigger id="assignment-kind" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="principal">Principale</SelectItem>
                    <SelectItem value="temporary">Temporaire (remplacement)</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="assignment-start">Date de début</FieldLabel>
                <Input
                  id="assignment-start"
                  type="date"
                  value={startsOn}
                  onChange={(e) => setStartsOn(e.target.value)}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="assignment-end">
                  Date de fin{kind === "temporary" ? "" : " (facultative)"}
                </FieldLabel>
                <Input
                  id="assignment-end"
                  type="date"
                  value={endsOn}
                  min={startsOn}
                  onChange={(e) => setEndsOn(e.target.value)}
                  required={kind === "temporary"}
                />
              </Field>
            </div>
            <FieldDescription>
              Bornes incluses. Pour une relève, terminez l'affectation précédente la veille du début de la suivante.
            </FieldDescription>
            {error ? <FieldError>{error}</FieldError> : null}
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            Annuler
          </Button>
          <Button type="submit" form="driver-assignment-form" disabled={pending}>
            {assignment ? "Enregistrer" : "Affecter"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
