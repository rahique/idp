"use client";

import type { TelemetrySnapshot } from "@/core/domain/telemetry";
import { useSubscription, type AsyncState } from "@/hooks/use-subscription";
import { useServices } from "@/providers/services-provider";

/** One live listener per box, on the latest reading only (never on the history). */
export function useLatestTelemetry(boxId: string): AsyncState<TelemetrySnapshot | null> {
  const services = useServices();
  return useSubscription(services?.telemetry ?? null, boxId, (telemetry, observer) =>
    telemetry.subscribeLatest(boxId, observer),
  );
}
