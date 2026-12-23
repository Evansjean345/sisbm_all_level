"use client";

import { type FormEvent, useEffect, useState } from "react";

import { Award, Gauge, Medal, Settings2, ShieldAlert } from "lucide-react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { ExportMenu } from "@/components/export-menu";
import { MetricCard, metricGridClass } from "@/components/metric-card";
import { useOptionalAccess } from "@/components/providers/access-provider";
import { EmptyState, ErrorState, LoadingRows } from "@/components/query-state";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DriverAvatar } from "@/features/driver/driver-avatar";
import { DriverPicker, formatDuration, PeriodPicker, usePeriod } from "@/features/driver/workspace/driver-filters";
import { DriverWorkspace } from "@/features/driver/workspace/driver-workspace";
import {
  useDriverActivity,
  useDriverMonthlyScores,
  useDriverRanking,
  useDriverScoreRules,
  useUpdateDriverScoreRules,
} from "@/hooks/api/use-driver-performance";
import { getErrorMessage } from "@/lib/axios";
import { formatDate, formatNumber } from "@/lib/format";
import type { DriverRankingRow, DriverScorePoints, DriverScoreRules } from "@/types/driver-performance";

const chartConfig = {
  score: { label: "Score de conduite", color: "var(--chart-1)" },
} satisfies ChartConfig;

const MONTHS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

function scoreTone(score: number | null): "success" | "warning" | "danger" | "neutral" {
  if (score === null) return "neutral";
  if (score >= 85) return "success";
  if (score >= 70) return "warning";
  return "danger";
}

const signed = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatNumber(Math.abs(n), Number.isInteger(n) ? 0 : 2)}`;

/**
 * Performance de conduite : score sur 100 = 100 + Σ (points × quantité),
 * borné entre 0 et 100, avec le barème GLOBAL (malus négatifs, bonus positifs)
 * que seule l'administration de la plateforme modifie.
 */
export function DriverPerformance() {
  const isPlatform = useOptionalAccess()?.isPlatform ?? false;
  const [driverId, setDriverId] = useState<string | undefined>();
  const [rulesOpen, setRulesOpen] = useState(false);
  const period = usePeriod();
  const ranking = useDriverRanking({ from: period.from, to: period.to });
  const activity = useDriverActivity(driverId, { from: period.from, to: period.to });
  const monthly = useDriverMonthlyScores(driverId, 6);
  const rules = useDriverScoreRules();

  const rows = ranking.data?.drivers ?? [];
  const noted = rows.filter((r) => r.score !== null);
  const current = rows.find((r) => r.driver.id === driverId);
  const a = activity.data;
  const labels = Object.fromEntries(
    (rules.data?.groups ?? []).flatMap((g) => g.criteria.map((c) => [c.criterion, c])),
  ) as Record<string, { label: string; unit: string }>;
  const series = (monthly.data ?? []).map((m) => ({
    month: `${MONTHS[Number(m.month.slice(5, 7)) - 1]} ${m.month.slice(2, 4)}`,
    score: m.score,
  }));

  return (
    <DriverWorkspace
      view="performance"
      actions={
        <Button variant="outline" onClick={() => setRulesOpen(true)} disabled={!rules.data}>
          <Settings2 data-icon="inline-start" />
          {isPlatform ? "Configurer le score" : "Barème du score"}
        </Button>
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-semibold text-lg">Performance de conduite</h2>
          <p className="text-muted-foreground text-sm">Score, infractions, classement et évolution mensuelle.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <PeriodPicker period={period} />
          <DriverPicker value={driverId} onChange={setDriverId} />
        </div>
      </div>

      {ranking.isError ? <ErrorState error={ranking.error} onRetry={() => ranking.refetch()} /> : null}

      {current && a ? (
        <div className={metricGridClass}>
          <MetricCard
            icon={Award}
            label="Score de conduite"
            value={current.score === null ? "—" : `${current.score}/100`}
            hint={
              current.score === null
                ? "Aucune activité sur la période."
                : current.score >= 85
                  ? "Conduite maîtrisée."
                  : "Des axes d'amélioration sont identifiés."
            }
          />
          <MetricCard
            icon={ShieldAlert}
            label="Infractions"
            value={a.metrics.overspeed + a.metrics.scheduleViolations + a.metrics.parkingProlonged}
            hint={`${a.metrics.overspeed} excès · ${a.metrics.scheduleViolations} hors horaires · ${a.metrics.parkingProlonged} stationnement(s) prolongé(s).`}
          />
          <MetricCard
            icon={Gauge}
            label="Points de la période"
            value={signed(current.pointsTotal)}
            hint="Somme des malus et bonus avant la borne 0–100."
          />
          <MetricCard
            icon={Medal}
            label="Classement"
            value={current.rank === null ? "—" : `#${current.rank} / ${noted.length}`}
            hint="Parmi les conducteurs notés sur la période."
          />
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Évolution mensuelle</CardTitle>
            <CardDescription>
              Score des six derniers mois avec le barème actuel ; un mois sans activité n'est pas noté.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!driverId || monthly.isPending ? (
              <LoadingRows rows={4} />
            ) : (
              <ChartContainer config={chartConfig} className="aspect-auto h-72 w-full">
                <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={34} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Line
                    dataKey="score"
                    type="monotone"
                    stroke="var(--color-score)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Classement des conducteurs</CardTitle>
            <CardDescription>
              Du {formatDate(period.from)} au {formatDate(period.to)}.
            </CardDescription>
            <CardAction>
              <ExportMenu<DriverRankingRow>
                title="Classement des conducteurs"
                filename="classement-conducteurs"
                disabled={rows.length === 0}
                filters={[`Du ${formatDate(period.from)} au ${formatDate(period.to)}`]}
                getRows={() => rows}
                columns={[
                  { header: "Rang", value: (r) => r.rank, width: 7 },
                  { header: "Conducteur", value: (r) => r.driver.fullName, width: 24 },
                  { header: "Matricule", value: (r) => r.driver.employeeCode ?? "", width: 12 },
                  { header: "Organisation", value: (r) => r.driver.organization?.name ?? "", width: 22 },
                  { header: "Note /100", value: (r) => r.score, width: 10 },
                  { header: "Points", value: (r) => r.pointsTotal, width: 9 },
                  { header: "Trajets", value: (r) => r.metrics.trips, width: 9 },
                  { header: "Distance (km)", value: (r) => Math.round(r.metrics.distanceMeters / 100) / 10, width: 12 },
                  { header: "Conduite", value: (r) => formatDuration(r.metrics.drivingSeconds), width: 11 },
                  { header: "Excès de vitesse", value: (r) => r.metrics.overspeed, width: 12 },
                  { header: "Stationnements prolongés", value: (r) => r.metrics.parkingProlonged, width: 14 },
                  { header: "Hors horaires", value: (r) => r.metrics.scheduleViolations, width: 11 },
                  { header: "Entrées de zone", value: (r) => r.metrics.geofenceEntries, width: 11 },
                  { header: "Sorties de zone", value: (r) => r.metrics.geofenceExits, width: 11 },
                ]}
              />
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {ranking.isPending ? (
              <LoadingRows rows={5} />
            ) : rows.length === 0 ? (
              <EmptyState icon={<Medal />} title="Aucun conducteur" description="Aucun conducteur dans ce périmètre." />
            ) : (
              rows.map((r) => (
                <button
                  key={r.driver.id}
                  type="button"
                  onClick={() => setDriverId(r.driver.id)}
                  className={`flex items-center gap-3 rounded-md p-1 text-left transition-colors hover:bg-primary/5 ${
                    r.driver.id === driverId ? "bg-primary/5 ring-1 ring-primary/30" : ""
                  }`}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-sm">
                    {r.rank ?? "–"}
                  </span>
                  <DriverAvatar name={r.driver.fullName} photoUrl={r.driver.photoUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-sm">{r.driver.fullName}</p>
                    <Progress
                      value={r.score ?? 0}
                      aria-label={`Score de ${r.driver.fullName} : ${r.score === null ? "non noté" : `${r.score} sur 100`}`}
                    />
                  </div>
                  <StatusBadge tone={scoreTone(r.score)} dot={false}>
                    {r.score ?? "—"}
                  </StatusBadge>
                </button>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {a && rules.data ? (
        <Card>
          <CardHeader>
            <CardTitle>Détail du calcul</CardTitle>
            <CardDescription>
              Score = 100 + Σ (points × quantité), borné entre 0 et 100 (
              {a.score === null ? "non noté" : `${a.score}/100`}). Malus négatifs, bonus positifs ; un critère à 0 point
              est ignoré.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <div className="overflow-x-auto">
              <Table className="min-w-[40rem] **:data-[slot='table-cell']:px-4 **:data-[slot='table-head']:px-4">
                <TableHeader>
                  <TableRow>
                    <TableHead>Critère</TableHead>
                    <TableHead className="text-right">Quantité</TableHead>
                    <TableHead className="text-right">Points</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rules.data.groups.flatMap((g) =>
                    g.criteria.map((c, i) => {
                      const line = a.lines.find((l) => l.criterion === c.criterion);
                      return (
                        <TableRow
                          key={c.criterion}
                          className={line?.points === 0 ? "text-muted-foreground" : undefined}
                        >
                          <TableCell>
                            {i === 0 ? <span className="block text-muted-foreground text-xs">{g.label}</span> : null}
                            {c.label}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatNumber(line?.quantity ?? 0, Number.isInteger(line?.quantity ?? 0) ? 0 : 2)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {signed(line?.points ?? 0)} <span className="text-muted-foreground text-xs">{c.unit}</span>
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {signed(line?.total ?? 0)}
                          </TableCell>
                        </TableRow>
                      );
                    }),
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {rules.data ? (
        <ScoreRulesDialog
          open={rulesOpen}
          onOpenChange={setRulesOpen}
          rules={rules.data}
          readOnly={!isPlatform}
          labels={labels}
        />
      ) : null}
    </DriverWorkspace>
  );
}

/** Barème global : modifiable par la plateforme, consultable par les clients. */
function ScoreRulesDialog({
  open,
  onOpenChange,
  rules,
  readOnly,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rules: DriverScoreRules;
  readOnly: boolean;
  labels: Record<string, { label: string; unit: string }>;
}) {
  const save = useUpdateDriverScoreRules();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValues(Object.fromEntries(Object.entries(rules.points).map(([k, v]) => [k, String(v)])));
    setError(null);
  }, [open, rules]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const points: Partial<DriverScorePoints> = {};
    for (const [k, v] of Object.entries(values)) {
      const n = Number(v.replace(",", "."));
      if (v.trim() === "" || !Number.isFinite(n) || n < -100 || n > 100) {
        setError(`${labels[k]?.label ?? k} : de −100 à +100 points.`);
        return;
      }
      points[k as keyof DriverScorePoints] = n;
    }
    save.mutate(points, {
      onSuccess: () => {
        toast.success("Barème enregistré", { description: "Les scores sont recalculés avec ces points." });
        onOpenChange(false);
      },
      onError: (e) => setError(getErrorMessage(e)),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{readOnly ? "Barème du score" : "Configurer le score"}</DialogTitle>
          <DialogDescription>
            Points par critère : négatif = malus, positif = bonus, 0 = ignoré. Score = 100 + Σ (points × quantité),
            borné entre 0 et 100. Barème commun à toutes les organisations
            {rules.updatedAt ? ` — modifié le ${formatDate(rules.updatedAt)}` : ""}.
          </DialogDescription>
        </DialogHeader>
        <form id="driver-score-rules-form" onSubmit={submit}>
          <FieldGroup>
            {rules.groups.map((g) => (
              <FieldSet key={g.key}>
                <FieldLegend variant="label">{g.label}</FieldLegend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {g.criteria.map((c) => (
                    <Field key={c.criterion}>
                      <FieldLabel htmlFor={`score-${c.criterion}`}>{c.label}</FieldLabel>
                      <Input
                        id={`score-${c.criterion}`}
                        type="number"
                        inputMode="decimal"
                        step={0.5}
                        min={-100}
                        max={100}
                        value={values[c.criterion] ?? ""}
                        onChange={(e) => setValues((v) => ({ ...v, [c.criterion]: e.target.value }))}
                        disabled={readOnly}
                        required
                      />
                      <FieldDescription>Points {c.unit}.</FieldDescription>
                    </Field>
                  ))}
                </div>
              </FieldSet>
            ))}
            {error ? <FieldError>{error}</FieldError> : null}
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={save.isPending}>
            {readOnly ? "Fermer" : "Annuler"}
          </Button>
          {readOnly ? null : (
            <Button type="submit" form="driver-score-rules-form" disabled={save.isPending}>
              Enregistrer le barème
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
