import type { TemperatureThresholds } from "../domain/box";
import type { TemperatureStatus } from "../domain/status";
import type { TelemetrySnapshot } from "../domain/telemetry";

/** Classifies a temperature against the box's thresholds. Bounds are inclusive. */
export function evaluateTemperature(
  temperatureC: number | null,
  thresholds: TemperatureThresholds,
): TemperatureStatus {
  if (temperatureC === null || Number.isNaN(temperatureC)) return "unknown";
  if (temperatureC < thresholds.minC) return "too-low";
  if (temperatureC > thresholds.maxC) return "too-high";
  return "normal";
}

export interface BoxTemperature {
  status: TemperatureStatus;
  /** The temperature behind the status: the probe furthest out of range, else the warmest. */
  temperatureC: number | null;
}

/**
 * The box's temperature status over every probe: too warm if any probe is above the
 * range, else too cold if any is below it. Too warm wins because it spoils contents faster.
 */
export function evaluateBoxTemperature(
  snapshot: Pick<TelemetrySnapshot, "temperatureC" | "probesC"> | null,
  thresholds: TemperatureThresholds,
): BoxTemperature {
  if (!snapshot) return { status: "unknown", temperatureC: null };
  const probes = snapshot.probesC.filter((value): value is number => value !== null && !Number.isNaN(value));
  const values = probes.length > 0 ? probes : snapshot.temperatureC === null ? [] : [snapshot.temperatureC];
  if (values.length === 0) return { status: "unknown", temperatureC: null };

  const warmest = Math.max(...values);
  const coldest = Math.min(...values);
  if (warmest > thresholds.maxC) return { status: "too-high", temperatureC: warmest };
  if (coldest < thresholds.minC) return { status: "too-low", temperatureC: coldest };
  return { status: "normal", temperatureC: warmest };
}
