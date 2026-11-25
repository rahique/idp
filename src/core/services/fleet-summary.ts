import type { AlertEngine } from "../alerts/alert-engine";
import type { Alert } from "../domain/alert";
import type { Box } from "../domain/box";
import type { TelemetrySnapshot } from "../domain/telemetry";
import { evaluateConnection } from "./connection-status";
import type { TemperatureUnit } from "./units";

export interface FleetSummary {
  total: number;
  online: number;
  /** Offline, or never reported. */
  offline: number;
  /** Mean of the latest temperatures of online boxes; null when none report one. */
  averageTemperatureC: number | null;
  openDoors: number;
  alerts: Alert[];
}

/** Overview numbers for all of a user's boxes, from each box's latest reading. */
export function summarizeFleet(
  boxes: readonly Box[],
  latest: ReadonlyMap<string, TelemetrySnapshot | null>,
  engine: AlertEngine,
  now: number,
  unit: TemperatureUnit = "C",
): FleetSummary {
  let online = 0;
  let openDoors = 0;
  const temperatures: number[] = [];
  const alerts: Alert[] = [];

  for (const box of boxes) {
    const snapshot = latest.get(box.id) ?? null;
    if (!snapshot) continue;
    const isOnline = evaluateConnection(snapshot.recordedAt, now) === "online";
    if (isOnline) {
      online += 1;
      if (snapshot.temperatureC !== null) temperatures.push(snapshot.temperatureC);
    }
    if (snapshot.door === "open") openDoors += 1;
    alerts.push(...engine.evaluate({ box, snapshot, now, unit }));
  }

  return {
    total: boxes.length,
    online,
    offline: boxes.length - online,
    averageTemperatureC: temperatures.length
      ? Math.round((temperatures.reduce((sum, t) => sum + t, 0) / temperatures.length) * 10) / 10
      : null,
    openDoors,
    alerts: alerts.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.triggeredAt - a.triggeredAt),
  };
}

const SEVERITY_RANK = { critical: 0, warning: 1, info: 2 } as const;
