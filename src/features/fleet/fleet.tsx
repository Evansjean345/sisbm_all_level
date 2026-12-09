"use client";

import { useCallback, useMemo, useState } from "react";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { ArrowLeft, ArrowUpDown } from "lucide-react";

import { useOptionalAccess } from "@/components/providers/access-provider";
import { ErrorState } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FleetAlerts } from "@/features/fleet/fleet-alerts";
import { FleetKpis } from "@/features/fleet/fleet-kpis";
import { FleetMapCard, type TypeFilter } from "@/features/fleet/fleet-map-card";
import { FleetQuickLinks } from "@/features/fleet/fleet-quick-links";
import { FleetScopeFilters } from "@/features/fleet/fleet-scope-filters";
import {
  ALL_FLEETS,
  ALL_ORGANIZATIONS,
  FLEET_SORTS,
  type FleetSort,
  fleetOrganizations,
  organizationKey,
  sortVehicles,
} from "@/features/fleet/fleet-sort";
import { CATEGORY_OF, deriveAlerts, type FleetCategory, fleetState } from "@/features/fleet/fleet-state";
import { FleetVehicleList } from "@/features/fleet/fleet-vehicle-list";
import { REPLAY_IDLE, type ReplayState } from "@/features/fleet/trip-replay";
import { type TrackPeriod, useTrackRange } from "@/features/fleet/use-track-range";
import { VehicleTripPanel } from "@/features/fleet/vehicle-trip-panel";
import { useFleet, useTrack } from "@/hooks/api/use-fleet";
import { useVehicleGroup, useVehicleGroups } from "@/hooks/api/use-groups";
import { useVehicle } from "@/hooks/api/use-vehicles";
import { useLiveVehicles } from "@/hooks/use-live-vehicles";
import { toNumber } from "@/lib/format";
import { summarizeTrack, toSegments } from "@/lib/track";
import type { Group } from "@/types/group";
import type { VehicleDetail } from "@/types/vehicle";

const EMPTY_GROUPS: Group[] = [];

interface FleetProps {
  /** Vue dédiée à un véhicule (/dashboard/fleet/[id]). */
  vehicleId?: string;
}

export function Fleet({ vehicleId }: FleetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const single = Boolean(vehicleId);

  const fleet = useFleet(!single);
  const singleVehicle = useVehicle(vehicleId);
  const selectedId = vehicleId ?? searchParams.get("vehicle");

  const [period, setPeriod] = useState<TrackPeriod>("today");
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [onlyValidFix, setOnlyValidFix] = useState(false);
  const [replay, setReplay] = useState<ReplayState>(REPLAY_IDLE);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [hidden, setHidden] = useState<Set<FleetCategory>>(() => new Set());
  const [sideTab, setSideTab] = useState<"alerts" | "vehicles">("alerts");
  const [sort, setSort] = useState<FleetSort>("organization");
  // Périmètre affiché : dans l'URL (?org=…&fleet=…) pour pouvoir partager la vue.
  const platform = useOptionalAccess()?.isPlatform ?? false;
  const orgFilter = (platform && searchParams.get("org")) || ALL_ORGANIZATIONS;
  const fleetFilter = searchParams.get("fleet") ?? ALL_FLEETS;

  // Flottes (groupes de véhicules) du client choisi ; aux niveaux 2 et 3, celles de l'organisation du compte.
  const fleetsQuery = useVehicleGroups(
    { organizationId: platform && orgFilter !== ALL_ORGANIZATIONS ? orgFilter : undefined, perPage: 100 },
    { enabled: !single && (!platform || orgFilter !== ALL_ORGANIZATIONS) },
  );
  const fleets = fleetsQuery.data?.data ?? EMPTY_GROUPS;
  // Membres de la flotte choisie (GET /vehicle-groups/:id).
  const fleetDetail = useVehicleGroup(fleetFilter === ALL_FLEETS ? undefined : fleetFilter);
  const fleetMembers = useMemo(
    () => (fleetDetail.data ? new Set(fleetDetail.data.members.map((m) => m.id)) : null),
    [fleetDetail.data],
  );

  const fetchedVehicles: VehicleDetail[] = useMemo(() => {
    if (!single) return fleet.vehicles;
    return singleVehicle.data ? [singleVehicle.data] : [];
  }, [single, fleet.vehicles, singleVehicle.data]);
  // Positions reçues en temps réel (SSE) superposées à celles de l'API.
  const allVehicles = useLiveVehicles(fetchedVehicles);

  const organizations = useMemo(() => fleetOrganizations(allVehicles), [allVehicles]);
  // Véhicules du périmètre (client, puis flotte) : base des KPI, des alertes, de la légende et de la carte.
  const inScope = useCallback(
    (v: VehicleDetail) =>
      (orgFilter === ALL_ORGANIZATIONS || organizationKey(v) === orgFilter) &&
      (fleetFilter === ALL_FLEETS || !fleetMembers || fleetMembers.has(v.id)),
    [orgFilter, fleetFilter, fleetMembers],
  );
  const orgVehicles = useMemo(() => allVehicles.filter(inScope), [allVehicles, inScope]);
  const scoped = orgFilter !== ALL_ORGANIZATIONS || fleetFilter !== ALL_FLEETS;

  const visibleVehicles = useMemo(
    () =>
      sortVehicles(
        allVehicles.filter(
          (v) =>
            v.id === selectedId ||
            (inScope(v) &&
              (typeFilter === "all" || v.vehicleType === typeFilter) &&
              !hidden.has(CATEGORY_OF[fleetState(v)])),
        ),
        sort,
      ),
    [allVehicles, inScope, typeFilter, hidden, selectedId, sort],
  );

  const alerts = useMemo(() => deriveAlerts(orgVehicles), [orgVehicles]);
  const selected = allVehicles.find((v) => v.id === selectedId) ?? null;

  const range = useTrackRange(period, day);
  const track = useTrack(selected?.device?.id, range, onlyValidFix);
  const limit = toNumber(selected?.speedLimitKph);
  const trackData = useMemo(() => {
    const points = track.data ?? [];
    if (points.length === 0) return null;
    const summary = summarizeTrack(points, limit);
    return {
      points,
      segments: toSegments(points, limit),
      stops: summary.stops,
      summary,
    };
  }, [track.data, limit]);
  const lastHeading = trackData?.points[trackData.points.length - 1]?.direction ?? null;

  const select = useCallback(
    (id: string | null) => {
      setReplay(REPLAY_IDLE);
      if (single) return;
      const params = new URLSearchParams(searchParams.toString());
      if (id) params.set("vehicle", id);
      else params.delete("vehicle");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [single, searchParams, router, pathname],
  );

  function replaceParams(update: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    update(params);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function changeOrganization(id: string) {
    replaceParams((params) => {
      if (id === ALL_ORGANIZATIONS) params.delete("org");
      else params.set("org", id);
      // Les flottes appartiennent à un client : changer de client remet la flotte à « toutes ».
      params.delete("fleet");
      // Le véhicule suivi reste sélectionné seulement s'il appartient à l'organisation choisie.
      if (selected && id !== ALL_ORGANIZATIONS && organizationKey(selected) !== id) params.delete("vehicle");
    });
  }

  function changeFleet(id: string) {
    replaceParams((params) => {
      if (id === ALL_FLEETS) params.delete("fleet");
      else params.set("fleet", id);
    });
  }

  function toggleCategory(category: FleetCategory) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }

  const refresh = () => {
    if (single) void singleVehicle.refetch();
    else fleet.refetch();
    void track.refetch();
  };

  const fleetName = fleetFilter === ALL_FLEETS ? null : (fleets.find((g) => g.id === fleetFilter)?.name ?? null);
  let scopeLabel = `${organizations.length} organisation${organizations.length > 1 ? "s" : ""}`;
  if (orgFilter !== ALL_ORGANIZATIONS) scopeLabel = organizations.find((o) => o.id === orgFilter)?.name ?? "";
  if (fleetName)
    scopeLabel = scopeLabel && orgFilter !== ALL_ORGANIZATIONS ? `${scopeLabel} · ${fleetName}` : fleetName;

  const tripPanel = selected ? (
    <VehicleTripPanel
      vehicle={selected}
      period={period}
      onPeriodChange={(p) => {
        setPeriod(p);
        setReplay(REPLAY_IDLE);
      }}
      day={day}
      onDayChange={(d) => {
        setDay(d);
        setReplay(REPLAY_IDLE);
      }}
      onlyValidFix={onlyValidFix}
      onOnlyValidFixChange={setOnlyValidFix}
      points={trackData?.points ?? []}
      summary={trackData?.summary ?? null}
      loading={track.isPending && Boolean(selected.device)}
      fetching={track.isFetching}
      error={track.isError ? track.error : null}
      onRetry={() => void track.refetch()}
      replay={replay}
      onReplayChange={setReplay}
      onClose={single ? undefined : () => select(null)}
      className="xl:h-full xl:overflow-y-auto"
    />
  ) : null;

  if (single && singleVehicle.isError) {
    return <ErrorState error={singleVehicle.error} onRetry={() => void singleVehicle.refetch()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Indicateur pour la flotte et kpi  */}
      {single ? (
        <div>
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href={`/dashboard/fleet?vehicle=${vehicleId}`} prefetch={false}>
              <ArrowLeft data-icon="inline-start" />
              Toute la flotte
            </Link>
          </Button>
        </div>
      ) : (
        <>
          <FleetKpis
            vehicles={orgVehicles}
            total={scoped ? orgVehicles.length : fleet.total}
            loading={fleet.isPending}
          />
          <FleetScopeFilters
            showOrganization={platform}
            organizations={organizations}
            organizationFilter={orgFilter}
            onOrganizationChange={changeOrganization}
            fleets={fleets}
            fleetsLoading={fleetsQuery.isPending && fleetsQuery.fetchStatus !== "idle"}
            fleetFilter={fleetFilter}
            onFleetChange={changeFleet}
          />
        </>
      )}

      <div className="grid gap-4 xl:h-[calc(100dvh-var(--dashboard-header-height)-12rem)] xl:min-h-[600px] xl:grid-cols-[minmax(0,1fr)_380px]">
        <FleetMapCard
          className="h-[70dvh] xl:h-full"
          title={single && selected ? `Suivi de ${selected.registration}` : "Suivi en temps réel"}
          compact={single}
          allVehicles={orgVehicles}
          vehicles={visibleVehicles}
          focusKey={`${orgFilter}:${fleetFilter}:${fleetMembers ? "ok" : "…"}`}
          selectedId={selectedId}
          onSelect={(id) => select(id)}
          track={trackData}
          replayIndex={replay.index}
          selectedHeading={lastHeading}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
          hiddenCategories={hidden}
          onToggleCategory={toggleCategory}
          refreshing={fleet.isFetching || singleVehicle.isFetching || track.isFetching}
          onRefresh={refresh}
        />

        {tripPanel ?? (
          <Card className="min-h-0 gap-3 xl:h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {sideTab === "alerts" ? "Alertes en direct" : "Véhicules"}
                <Badge
                  variant={sideTab === "alerts" && alerts.length > 0 ? "destructive" : "secondary"}
                  className="rounded-full"
                >
                  {sideTab === "alerts" ? alerts.length : visibleVehicles.length}
                </Badge>
              </CardTitle>
              <CardAction>
                <Tabs value={sideTab} onValueChange={(v) => setSideTab(v as "alerts" | "vehicles")}>
                  <TabsList>
                    <TabsTrigger value="alerts" className="text-xs">
                      Alertes
                    </TabsTrigger>
                    <TabsTrigger value="vehicles" className="text-xs">
                      Véhicules
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardAction>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col gap-2 px-0">
              {sideTab === "vehicles" && !fleet.isPending && !fleet.isError ? (
                <div className="flex items-center justify-between gap-2 px-4">
                  <span className="text-muted-foreground text-xs">{scopeLabel}</span>
                  <Select value={sort} onValueChange={(v) => setSort(v as FleetSort)}>
                    <SelectTrigger size="sm" aria-label="Trier les véhicules">
                      <ArrowUpDown className="size-3.5 text-muted-foreground" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" align="end">
                      <SelectGroup>
                        {FLEET_SORTS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <ScrollArea className="h-[420px] xl:h-auto xl:min-h-0 xl:flex-1">
                <div className="px-4 pb-2">
                  {fleet.isPending ? (
                    <div className="flex flex-col gap-2.5">
                      {Array.from({ length: 5 }, (_, i) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: squelettes statiques
                        <Skeleton key={i} className="h-20 rounded-xl" />
                      ))}
                    </div>
                  ) : fleet.isError ? (
                    <ErrorState error={fleet.error} onRetry={fleet.refetch} />
                  ) : sideTab === "alerts" ? (
                    <FleetAlerts alerts={alerts} onSelect={(id) => select(id)} />
                  ) : (
                    <FleetVehicleList
                      vehicles={visibleVehicles}
                      selectedId={selectedId}
                      onSelect={(id) => select(id)}
                      groupByOrganization={sort === "organization" && orgFilter === ALL_ORGANIZATIONS && platform}
                      showOrganization={orgFilter === ALL_ORGANIZATIONS && platform}
                    />
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}
      </div>

      {!single ? <FleetQuickLinks /> : null}
    </div>
  );
}
