"use client";

import { useMemo, useState } from "react";

import { Search, X } from "lucide-react";

import { ErrorState, LoadingRows } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { OrganizationFilter } from "@/features/common/organization/organization-select";
import { useEventReportOptions } from "@/hooks/api/use-event-reports";
import { useVehicles } from "@/hooks/api/use-vehicles";
import { isPlatformScope } from "@/lib/axios";
import type { EventFamily, EventSeverity } from "@/types/alert";
import type { EventReportColumn, EventReportOptions, EventReportRequest } from "@/types/event-report";

import {
  defaultReportPeriod,
  ReportExportButtons,
  ReportPeriodField,
  ReportPreview,
  reportPeriodProblem,
} from "./report-shared";

/**
 * Événements cochés → filtre de l'API : une famille entièrement cochée part en
 * `families` (elle couvre aussi les événements anciens sans famille stockée),
 * le reste en `types`. Rien de coché : tous les événements.
 */
function filtreEvenements(
  options: EventReportOptions,
  coches: ReadonlySet<string>,
): { families: EventFamily[]; types: string[] } {
  const families: EventFamily[] = [];
  const types: string[] = [];
  for (const f of options.families) {
    const codes = f.events.map((e) => e.code);
    const choisis = codes.filter((c) => coches.has(c));
    if (choisis.length === codes.length && codes.length > 0) families.push(f.family);
    else types.push(...choisis);
  }
  return { families, types };
}

/** Case d'une famille : cochée, décochée ou partielle. */
function etatFamille(choisis: number, total: number): boolean | "indeterminate" {
  if (choisis === 0) return false;
  return choisis === total ? true : "indeterminate";
}

/**
 * Rapport PERSONNALISÉ : période, client (SuperAdmin), événements (types /
 * familles), gravités, véhicules et colonnes au choix ; export Excel ou PDF.
 *
 * `organizationId` fixé (espace d'un client) : le choix du client disparaît.
 */
export function CustomEventReport({ organizationId: fixe }: { organizationId?: string }) {
  const options = useEventReportOptions();
  const [period, setPeriod] = useState(defaultReportPeriod);
  const [organizationChoisie, setOrganizationChoisie] = useState<string | undefined>(undefined);
  const [evenements, setEvenements] = useState<Set<string>>(() => new Set());
  const [gravites, setGravites] = useState<EventSeverity[]>([]);
  const [vehicules, setVehicules] = useState<Map<string, string>>(() => new Map());
  const [colonnes, setColonnes] = useState<EventReportColumn[] | null>(null);
  const [recherche, setRecherche] = useState("");

  const plateforme = isPlatformScope();
  const choixClient = !fixe && plateforme;
  const organizationId = fixe ?? organizationChoisie;
  // Filtre par véhicule : un client précis (le SuperAdmin choisit d'abord le client).
  const vehiculesDisponibles = !plateforme || Boolean(organizationId);
  const listeVehicules = useVehicles(
    { organizationId, search: recherche.trim() || undefined, perPage: 100 },
    { enabled: vehiculesDisponibles },
  );

  const colonnesChoisies = colonnes ?? options.data?.defaultColumns ?? [];
  const problem = options.data ? reportPeriodProblem(period, options.data.maxDays) : null;
  const request = useMemo<EventReportRequest | null>(() => {
    if (!options.data || problem || colonnesChoisies.length === 0) return null;
    const { families, types } = filtreEvenements(options.data, evenements);
    return {
      kind: "custom",
      from: period.from,
      to: period.to,
      organizationId,
      families,
      types,
      severities: gravites,
      vehicleIds: [...vehicules.keys()],
      columns: colonnesChoisies,
    };
  }, [options.data, problem, period, organizationId, evenements, gravites, vehicules, colonnesChoisies]);

  if (options.isError) return <ErrorState error={options.error} onRetry={() => options.refetch()} />;
  if (!options.data) return <LoadingRows rows={6} />;
  const o = options.data;

  function changerClient(id: string | undefined) {
    setOrganizationChoisie(id);
    // Les véhicules choisis appartenaient à l'ancien client.
    setVehicules(new Map());
  }

  function basculer(codes: string[], coche: boolean) {
    setEvenements((avant) => {
      const apres = new Set(avant);
      for (const c of codes) {
        if (coche) apres.add(c);
        else apres.delete(c);
      }
      return apres;
    });
  }

  function basculerVehicule(id: string, registration: string, coche: boolean) {
    setVehicules((avant) => {
      const apres = new Map(avant);
      if (coche) {
        if (apres.size < o.maxVehicles) apres.set(id, registration);
      } else apres.delete(id);
      return apres;
    });
  }

  function basculerColonne(colonne: EventReportColumn, coche: boolean) {
    const actuelles = new Set(colonnesChoisies);
    if (coche) actuelles.add(colonne);
    else actuelles.delete(colonne);
    // Ordre du référentiel, comme dans le fichier exporté.
    setColonnes(o.columns.map((c) => c.value).filter((c) => actuelles.has(c)));
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>1. Période{choixClient ? " et client" : ""}</CardTitle>
          <CardDescription>Bornes incluses, {o.maxDays} jours au plus (heure d'Abidjan).</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ReportPeriodField value={period} onChange={setPeriod} problem={problem} />
          {choixClient ? (
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-sm">Client</span>
              <OrganizationFilter value={organizationChoisie} onChange={changerClient} className="w-full sm:w-80" />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            2. Événements
            <Badge variant="secondary">{evenements.size === 0 ? "Tous" : `${evenements.size} choisi(s)`}</Badge>
          </CardTitle>
          <CardDescription>
            Cochez les événements à exporter, ou une famille entière. Aucune case cochée : tous les événements.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {o.families.map((f) => {
              const codes = f.events.map((e) => e.code);
              const nb = codes.filter((c) => evenements.has(c)).length;
              return (
                <fieldset key={f.family} className="rounded-lg border p-3">
                  <legend className="flex items-center gap-2 px-1">
                    <Checkbox
                      id={`famille-${f.family}`}
                      checked={etatFamille(nb, codes.length)}
                      onCheckedChange={(v) => basculer(codes, v === true)}
                    />
                    <Label htmlFor={`famille-${f.family}`} className="cursor-pointer">
                      {f.label}
                    </Label>
                    <span className="text-muted-foreground text-xs">
                      {nb}/{codes.length}
                    </span>
                  </legend>
                  <div className="flex flex-col gap-1.5 pt-1">
                    {f.events.map((e) => (
                      <div key={e.code} className="flex items-start gap-2">
                        <Checkbox
                          id={`evenement-${e.code}`}
                          className="mt-0.5"
                          checked={evenements.has(e.code)}
                          onCheckedChange={(v) => basculer([e.code], v === true)}
                        />
                        <Label htmlFor={`evenement-${e.code}`} className="cursor-pointer font-normal leading-snug">
                          {e.label}
                        </Label>
                      </div>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
          {evenements.size > 0 ? (
            <div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setEvenements(new Set())}>
                <X /> Tout décocher (tous les événements)
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>3. Gravité</CardTitle>
            <CardDescription>Aucune sélection : toutes les gravités.</CardDescription>
          </CardHeader>
          <CardContent>
            <ToggleGroup
              type="multiple"
              variant="outline"
              value={gravites}
              onValueChange={(v) => setGravites(v as EventSeverity[])}
              aria-label="Gravité"
            >
              {o.severities.map((s) => (
                <ToggleGroupItem key={s.value} value={s.value} className="px-3">
                  {s.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              4. Véhicules
              <Badge variant="secondary">{vehicules.size === 0 ? "Tous" : `${vehicules.size} choisi(s)`}</Badge>
            </CardTitle>
            <CardDescription>
              {vehiculesDisponibles
                ? `Aucune sélection : tous les véhicules (${o.maxVehicles} au plus).`
                : "Choisissez d'abord un client pour filtrer par véhicule."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {vehicules.size > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {[...vehicules].map(([id, registration]) => (
                  <Badge key={id} variant="outline" className="gap-1">
                    {registration}
                    <button
                      type="button"
                      aria-label={`Retirer ${registration}`}
                      onClick={() => basculerVehicule(id, registration, false)}
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            ) : null}
            {vehiculesDisponibles ? (
              <>
                <div className="relative">
                  <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Rechercher une immatriculation…"
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                  />
                </div>
                <ScrollArea className="h-44 rounded-md border">
                  {listeVehicules.isLoading ? <LoadingRows rows={3} /> : null}
                  {!listeVehicules.isLoading && (listeVehicules.data?.data ?? []).length === 0 ? (
                    <p className="p-3 text-muted-foreground text-sm">Aucun véhicule.</p>
                  ) : null}
                  <div className="flex flex-col p-1">
                    {(listeVehicules.isLoading ? [] : (listeVehicules.data?.data ?? [])).map((v) => (
                      <div key={v.id} className="flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
                        <Checkbox
                          id={`vehicule-${v.id}`}
                          checked={vehicules.has(v.id)}
                          onCheckedChange={(c) => basculerVehicule(v.id, v.registration, c === true)}
                        />
                        <Label htmlFor={`vehicule-${v.id}`} className="flex min-w-0 cursor-pointer gap-2">
                          <span>{v.registration}</span>
                          {v.label ? (
                            <span className="truncate font-normal text-muted-foreground">{v.label}</span>
                          ) : null}
                        </Label>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>5. Colonnes exportées</CardTitle>
          <CardDescription>
            {colonnesChoisies.length === 0
              ? "Choisissez au moins une colonne."
              : "Les colonnes suivent l'ordre ci-dessous dans le fichier."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {o.columns.map((c) => (
              <div key={c.value} className="flex items-center gap-2">
                <Checkbox
                  id={`colonne-${c.value}`}
                  checked={colonnesChoisies.includes(c.value)}
                  onCheckedChange={(v) => basculerColonne(c.value, v === true)}
                />
                <Label htmlFor={`colonne-${c.value}`} className="cursor-pointer font-normal">
                  {c.label}
                </Label>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setColonnes(o.columns.map((c) => c.value))}>
              Toutes les colonnes
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setColonnes(null)}>
              Colonnes par défaut
            </Button>
          </div>
        </CardContent>
      </Card>

      <ReportPreview request={request} />

      <div className="flex justify-end">
        <ReportExportButtons request={request} />
      </div>
    </div>
  );
}
