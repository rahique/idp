import type { TemperatureThresholds } from "../domain/box";
import type { TemperatureStatus } from "../domain/status";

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
