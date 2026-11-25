"use client";

import { useEffect, useState } from "react";
import type { TelemetrySnapshot, TimeRangePreset } from "@/core/domain/telemetry";
import type { AsyncState } from "@/hooks/use-subscription";
import { useServices } from "@/providers/services-provider";

export const RANGE_DURATION_MS: Record<TimeRangePreset, number> = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

/** One-off history query (not a live listener) for the selected range. */
export function useTelemetryHistory(boxId: string, preset: TimeRangePreset): AsyncState<TelemetrySnapshot[]> {
  const services = useServices();
  const key = `${boxId}:${preset}`;
  const [state, setState] = useState<{ key: string; value: AsyncState<TelemetrySnapshot[]> } | null>(null);

  useEffect(() => {
    if (!services) return;
    let cancelled = false;
    const to = Date.now();
    services.telemetry
      .getHistory(boxId, { from: to - RANGE_DURATION_MS[preset], to })
      .then((data) => !cancelled && setState({ key, value: { status: "ready", data, error: null } }))
      .catch((error: Error) => !cancelled && setState({ key, value: { status: "error", data: null, error } }));
    return () => {
      cancelled = true;
    };
  }, [services, boxId, preset, key]);

  return state?.key === key ? state.value : { status: "loading", data: null, error: null };
}
