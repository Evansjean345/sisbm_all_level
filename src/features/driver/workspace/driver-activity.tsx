"use client";

import { useState } from "react";

import {
  Activity,
  Gauge,
  MapPin,
  ParkingCircle,
  Route,
  ShieldAlert,
  Timer,
} from "lucide-react";

import { ExportMenu } from "@/components/export-menu";
import { MetricCard, metricGridClass } from "@/components/metric-card";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import {
  Card,
  CardAction,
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
import { DriverEventsCard } from "@/features/driver/workspace/driver-events";
import {
  DriverPicker,
  formatDuration,
  PeriodPicker,
  usePeriod,
} from "@/features/driver/workspace/driver-filters";
import { DriverWorkspace } from "@/features/driver/workspace/driver-workspace";
import { useDriverActivity } from "@/hooks/api/use-driver-performance";
import { useDrivers } from "@/hooks/api/use-drivers";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import type { DriverTrip } from "@/types/driver-performance";

/**
 * Activité d'un conducteur sur une période : trajets et événements de
 * conduite de ses véhicules PENDANT ses affectations (un seul conducteur par
 * véhicule à la fois : l'attribution est sûre).
 */
export function DriverActivity() {
  const [driverId, setDriverId] = useState<string | undefined>();
  const period = usePeriod();
  const activity = useDriverActivity(driverId, {
    from: period.from,
    to: period.to,
  });
  const a = activity.data;
  const m = a?.metrics;
  // Même requête que le sélecteur (mise en cache) : nom du conducteur pour les exports.
  const drivers = useDrivers({ page: 1, perPage: 100 });
  const driverName = drivers.data?.data.find((d) => d.id === driverId)?.fullName;
  const periodLabel = `Du ${formatDate(period.from)} au ${formatDate(period.to)}`;

  return (
    <DriverWorkspace view="activity">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-semibold text-lg">Activité du conducteur</h2>
          <p className="text-muted-foreground text-sm">
            Trajets GPS et événements attribués selon les affectations du
            conducteur.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <PeriodPicker period={period} />
          <DriverPicker value={driverId} onChange={setDriverId} />
        </div>
      </div>

      {!driverId ? (
        <EmptyState
          icon={<Activity />}
          title="Choisissez un conducteur"
          description="Son activité s'affiche pour la période sélectionnée."
        />
      ) : activity.isPending ? (
        <Card>
          <CardContent>
            <LoadingRows rows={6} />
          </CardContent>
        </Card>
      ) : activity.isError ? (
        <ErrorState error={activity.error} onRetry={() => activity.refetch()} />
      ) : m && a ? (
        <>
          <div className={metricGridClass}>
            <MetricCard
              icon={Route}
              label="Trajets"
              value={formatNumber(m.trips)}
              hint="Sur la période."
            />
            <MetricCard
              icon={Gauge}
              label="Kilométrage"
              value={`${formatNumber(m.distanceMeters / 1000)} km`}
              hint="Distance parcourue."
            />
            <MetricCard
              icon={Timer}
              label="Temps de conduite"
              value={formatDuration(m.drivingSeconds)}
              hint="Durée cumulée des trajets."
            />
            <MetricCard
              icon={ShieldAlert}
              label="Excès de vitesse"
              value={m.overspeed}
              hint={`${m.scheduleViolations} conduite(s) hors horaires.`}
            />
          </div>
          <div className={metricGridClass}>
            <MetricCard
              icon={ParkingCircle}
              label="Arrêts"
              value={m.stops}
              hint={`${formatDuration(m.parkingSeconds)} de stationnement · ${m.parkingProlonged} prolongé(s).`}
            />
            <MetricCard
              icon={MapPin}
              label="Zones"
              value={`${m.geofenceEntries} entrée(s)`}
              hint={`${m.geofenceExits} sortie(s) · ${formatDuration(m.geofenceSeconds)} en zone.`}
            />
            <MetricCard
              icon={MapPin}
              label="Points d'intérêt"
              value={`${m.siteEntries} atteint(s)`}
              hint={`${m.siteExits} sortie(s).`}
            />
            <MetricCard
              icon={Gauge}
              label="Score de la période"
              value={a.score === null ? "—" : `${a.score}/100`}
              hint={
                a.score === null
                  ? "Aucune activité à noter."
                  : `${a.pointsTotal > 0 ? "+" : ""}${a.pointsTotal} points.`
              }
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Trajets</CardTitle>
              <CardDescription>
                Les 200 plus récents de la période. Les adresses apparaissent
                quelques instants après la fin du trajet.
              </CardDescription>
              <CardAction>
                <ExportMenu<DriverTrip>
                  title="Trajets du conducteur"
                  filename="trajets-conducteur"
                  filters={[
                    driverName ? `Conducteur : ${driverName}` : "",
                    periodLabel,
                  ]}
                  getRows={() => a.trips}
                  disabled={a.trips.length === 0}
                  columns={[
                    { header: "Départ", value: (t) => t.startedAt, format: "datetime", width: 18 },
                    { header: "Véhicule", value: (t) => t.registration, width: 16 },
                    { header: "Lieu de départ", value: (t) => t.startAddress ?? "", width: 40 },
                    { header: "Lieu d'arrivée", value: (t) => t.endAddress ?? "", width: 40 },
                    { header: "Distance (km)", value: (t) => t.distanceKm, width: 14 },
                    { header: "Durée", value: (t) => formatDuration(t.durationSeconds), width: 12 },
                    { header: "Vitesse max. (km/h)", value: (t) => t.maxSpeedKph, width: 18 },
                  ]}
                />
              </CardAction>
            </CardHeader>
            <CardContent className="px-0">
              {a.trips.length === 0 ? (
                <p className="px-4 py-8 text-center text-muted-foreground text-sm">
                  Aucun trajet sur la période.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="min-w-[60rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Départ</TableHead>
                        <TableHead>Véhicule</TableHead>
                        <TableHead>Départ</TableHead>
                        <TableHead>Arrivé</TableHead>
                        <TableHead className="text-right">Distance</TableHead>
                        <TableHead className="text-right">Durée</TableHead>
                        <TableHead className="text-right">
                          Vitesse max.
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {a.trips.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell>{formatDateTime(t.startedAt)}</TableCell>
                          <TableCell>{t.registration}</TableCell>
                          <TableCell className="max-w-64 whitespace-normal">
                            {t.startAddress ?? "—"}
                          </TableCell>
                          <TableCell className="max-w-64 whitespace-normal">
                            {t.endAddress ?? "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumber(t.distanceKm, 1)} km
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatDuration(t.durationSeconds)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {t.maxSpeedKph === null
                              ? "—"
                              : `${formatNumber(t.maxSpeedKph)} km/h`}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <DriverEventsCard
            events={a.events}
            driverName={driverName}
            periodLabel={periodLabel}
          />
        </>
      ) : null}
    </DriverWorkspace>
  );
}
