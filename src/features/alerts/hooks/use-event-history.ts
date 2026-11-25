"use client";

import { useEffect, useState } from "react";
import type { Box } from "@/core/domain/box";
import type { TimeRangePreset } from "@/core/domain/telemetry";
import { deriveEvents, type BoxEvent } from "@/core/services/events";
import type { TemperatureUnit } from "@/core/services/units";
import type { AsyncState } from "@/hooks/use-subscription";
import { RANGE_DURATION_MS } from "@/features/monitoring/hooks/use-telemetry-history";
import { useServices } from "@/providers/services-provider";

/**
 * Events for the given boxes over a time range, derived from each box's
 * reading history (one query per box, not a live listener).
 */
export function useEventHistory(
  boxes: readonly Box[],
  preset: TimeRangePreset,
  unit: TemperatureUnit = "C",
): AsyncState<BoxEvent[]> {
  const services = useServices();
  // Re-query when the set of boxes or their settings (thresholds, shelves) change.
  const key = `${preset}:${unit}:${JSON.stringify(boxes)}`;
  const [state, setState] = useState<{ key: string; value: AsyncState<BoxEvent[]> } | null>(null);

  useEffect(() => {
    if (!services) return;
    let cancelled = false;
    const list: Box[] = JSON.parse(key.slice(key.indexOf(":", key.indexOf(":") + 1) + 1));
    const to = Date.now();
    const from = to - RANGE_DURATION_MS[preset];
    Promise.all(list.map((box) => services.telemetry.getHistory(box.id, { from, to }).then((history) => deriveEvents(box, history, { unit }))))
      .then((perBox) => {
        if (cancelled) return;
        const events = perBox.flat().sort((a, b) => b.at - a.at);
        setState({ key, value: { status: "ready", data: events, error: null } });
      })
      .catch((error: Error) => !cancelled && setState({ key, value: { status: "error", data: null, error } }));
    return () => {
      cancelled = true;
    };
  }, [services, key, preset, unit]);

  return state?.key === key ? state.value : { status: "loading", data: null, error: null };
}
