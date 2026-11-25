"use client";

import { useEffect, useState } from "react";
import type { TelemetrySnapshot } from "@/core/domain/telemetry";
import { useServices } from "@/providers/services-provider";

export interface FleetTelemetry {
  /** Latest snapshot per box ID; a box is missing until its first value arrives. */
  latest: ReadonlyMap<string, TelemetrySnapshot | null>;
  /** True once every box has delivered its first value (or an error). */
  ready: boolean;
}

/**
 * Live latest reading for each of the given boxes: one listener per box on
 * its `latest` value only. The Realtime Database SDK shares listeners on the
 * same path, so this costs nothing extra next to the box cards.
 */
export function useFleetTelemetry(boxIds: readonly string[]): FleetTelemetry {
  const services = useServices();
  const key = boxIds.join("|");
  const [state, setState] = useState<{ key: string; latest: Map<string, TelemetrySnapshot | null> }>({
    key: "",
    latest: new Map(),
  });

  useEffect(() => {
    if (!services) return;
    const ids = key ? key.split("|") : [];
    const unsubscribes = ids.map((boxId) =>
      services.telemetry.subscribeLatest(boxId, {
        next: (snapshot) =>
          setState((current) => {
            const latest = new Map(current.key === key ? current.latest : []);
            latest.set(boxId, snapshot);
            return { key, latest };
          }),
        error: () =>
          setState((current) => {
            const latest = new Map(current.key === key ? current.latest : []);
            latest.set(boxId, null);
            return { key, latest };
          }),
      }),
    );
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [services, key]);

  const latest = state.key === key ? state.latest : new Map<string, TelemetrySnapshot | null>();
  return { latest, ready: boxIds.every((id) => latest.has(id)) };
}
