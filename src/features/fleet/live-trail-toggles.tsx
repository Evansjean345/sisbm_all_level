"use client";

import { cn } from "cn";

import { LIVE_TRAIL } from "@/lib/live-trail";

interface LiveTrailTogglesProps {
  /** Trajet de la période choisie (historique des déplacements). */
  showHistory: boolean;
  onShowHistoryChange: (value: boolean) => void;
  /** Trace dynamique : 60 dernières secondes, temps réel. */
  showLive: boolean;
  onShowLiveChange: (value: boolean) => void;
  /** Points actuellement dans la trace dynamique. */
  livePoints: number;
}

/** Choix des tracés affichés pour le véhicule suivi (bas droite de la carte). */
export function LiveTrailToggles({
  showHistory,
  onShowHistoryChange,
  showLive,
  onShowLiveChange,
  livePoints,
}: LiveTrailTogglesProps) {
  const secondes = LIVE_TRAIL.durationMs / 1000;
  return (
    <div className="rounded-lg border bg-popover/95 p-2 text-popover-foreground shadow-md backdrop-blur">
      <p className="px-2 pb-1 font-medium text-muted-foreground text-xs">Tracés</p>
      <ul className="flex flex-col">
        <li>
          <button
            type="button"
            aria-pressed={showLive}
            onClick={() => onShowLiveChange(!showLive)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left text-sm transition-opacity hover:bg-muted",
              !showLive && "opacity-40",
            )}
          >
            <span className="h-1.5 w-5 rounded-full" style={{ backgroundColor: LIVE_TRAIL.color }} />
            <span className="flex-1">En direct · {secondes} s</span>
            {showLive ? (
              <span className="text-muted-foreground text-xs tabular-nums">
                {livePoints > 0 ? `${livePoints} pt${livePoints > 1 ? "s" : ""}` : "en attente"}
              </span>
            ) : null}
          </button>
        </li>
        <li>
          <button
            type="button"
            aria-pressed={showHistory}
            onClick={() => onShowHistoryChange(!showHistory)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left text-sm transition-opacity hover:bg-muted",
              !showHistory && "opacity-40",
            )}
          >
            <span className="h-1.5 w-5 rounded-full bg-primary" />
            <span className="flex-1">Trajet de la période</span>
          </button>
        </li>
      </ul>
    </div>
  );
}
