"use client";

import { useEffect, useMemo, useState } from "react";

import { CalendarRange } from "lucide-react";

import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDrivers } from "@/hooks/api/use-drivers";

/** « 12 h 05 », « 45 min ». */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  return `${h} h ${String(minutes % 60).padStart(2, "0")}`;
}

const PERIODS = [
  { value: "7", label: "7 derniers jours", days: 7 },
  { value: "30", label: "30 derniers jours", days: 30 },
  { value: "90", label: "90 derniers jours", days: 90 },
  { value: "365", label: "12 derniers mois", days: 365 },
] as const;

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Période glissante (bornes incluses, `AAAA-MM-JJ`) — 30 jours par défaut, comme l'API. */
export function usePeriod(initial: (typeof PERIODS)[number]["value"] = "30") {
  const [value, setValue] = useState<string>(initial);
  const { from, to } = useMemo(() => {
    const days = PERIODS.find((p) => p.value === value)?.days ?? 30;
    const end = new Date();
    const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - (days - 1)));
    return { from: iso(start), to: iso(end) };
  }, [value]);
  return { value, setValue, from, to };
}

export function PeriodPicker({ period }: { period: ReturnType<typeof usePeriod> }) {
  return (
    <Select value={period.value} onValueChange={period.setValue}>
      <SelectTrigger className="w-full sm:w-52" aria-label="Période">
        <CalendarRange className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {PERIODS.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

/** Choix d'un conducteur (100 premiers, par nom) ; sélectionne le premier par défaut. */
export function DriverPicker({ value, onChange }: { value: string | undefined; onChange: (driverId: string) => void }) {
  const drivers = useDrivers({ page: 1, perPage: 100 });
  const rows = drivers.data?.data ?? [];
  const first = rows[0]?.id;
  useEffect(() => {
    if (!value && first) onChange(first);
  }, [value, first, onChange]);

  return (
    <Select value={value ?? ""} onValueChange={onChange} disabled={drivers.isPending || rows.length === 0}>
      <SelectTrigger className="w-full sm:w-72" aria-label="Choisir le conducteur">
        <SelectValue
          placeholder={rows.length === 0 && !drivers.isPending ? "Aucun conducteur" : "Sélectionner un conducteur"}
        />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {rows.map((d) => (
            <SelectItem key={d.id} value={d.id}>
              {d.fullName}
              {d.organization ? ` · ${d.organization.name}` : ""}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
