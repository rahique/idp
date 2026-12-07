import type { Box } from "../domain/box";
import type { Severity } from "../domain/status";
import { shelfReadingAt, type TelemetrySnapshot } from "../domain/telemetry";
import { DEFAULT_STALE_AFTER_MS } from "./connection-status";
import { compartmentState, describeCompartment, occupancySource } from "./occupancy";
import { evaluateBoxTemperature } from "./temperature-status";
import { formatTemperature, type TemperatureUnit } from "./units";
import { trackedCompartmentKeys } from "../domain/shelf-grid";

export type BoxEventType =
  | "door-opened"
  | "door-closed"
  | "temperature-high"
  | "temperature-low"
  | "temperature-normal"
  | "compartment-emptied"
  | "compartment-refilled"
  | "data-gap";

export interface BoxEvent {
  id: string;
  type: BoxEventType;
  boxId: string;
  severity: Severity;
  message: string;
  /** When it happened, from the sensor's own timestamp (epoch ms). */
  at: number;
}

/**
 * Turns a box's reading history into events by comparing each reading with
 * the one before it: door opened/closed, temperature leaving or returning to
 * range, a tracked compartment emptying or refilling, and gaps in the data
 * (the device was offline). The first reading only sets the starting state.
 *
 * A gap must be longer than `gapAfterMs` and also 3× the history's typical
 * spacing, so a device that simply reports every few minutes (or a
 * downsampled long range) is not reported as offline between every reading.
 * Newest first.
 */
export function deriveEvents(
  box: Box,
  history: readonly TelemetrySnapshot[],
  { gapAfterMs = DEFAULT_STALE_AFTER_MS, unit = "C" }: { gapAfterMs?: number; unit?: TemperatureUnit } = {},
): BoxEvent[] {
  const readings = [...history].sort((a, b) => a.recordedAt - b.recordedAt);
  const gapThreshold = Math.max(gapAfterMs, 3 * medianSpacing(readings));
  const events: BoxEvent[] = [];
  const push = (type: BoxEventType, severity: Severity, message: string, at: number) =>
    events.push({ id: `${box.id}:${type}:${at}:${events.length}`, type, boxId: box.id, severity, message, at });

  for (let i = 1; i < readings.length; i++) {
    const previous = readings[i - 1];
    const current = readings[i];
    const at = current.recordedAt;

    if (at - previous.recordedAt > gapThreshold) {
      const minutes = Math.round((at - previous.recordedAt) / 60_000);
      push("data-gap", "warning", `${box.name}: no data for ${minutes} min`, previous.recordedAt);
    }

    if (previous.door !== "open" && current.door === "open") push("door-opened", "warning", `${box.name}: door opened`, at);
    if (previous.door === "open" && current.door === "closed") push("door-closed", "info", `${box.name}: door closed`, at);

    const before = evaluateBoxTemperature(previous, box.thresholds).status;
    const afterTemperature = evaluateBoxTemperature(current, box.thresholds);
    const after = afterTemperature.status;
    if (before !== after && after !== "unknown") {
      const temp = formatTemperature(afterTemperature.temperatureC, unit);
      if (after === "too-high") push("temperature-high", "critical", `${box.name}: too warm (${temp})`, at);
      else if (after === "too-low") push("temperature-low", "warning", `${box.name}: too cold (${temp})`, at);
      else if (before !== "unknown") push("temperature-normal", "info", `${box.name}: back in range (${temp})`, at);
    }

    box.shelves.forEach((shelf, slot) => {
      const was = shelfReadingAt(previous, slot);
      const now = shelfReadingAt(current, slot);
      const tracked = trackedCompartmentKeys(shelf.grid);
      if (tracked.length === 0) return;
      // One sensor for the whole shelf: one event, not one per compartment.
      if (occupancySource(now) === "shelf") {
        if (was.state === "filled" && now.state === "empty") push("compartment-emptied", "info", `${box.name}: ${shelf.name} emptied`, at);
        if (was.state === "empty" && now.state === "filled") push("compartment-refilled", "info", `${box.name}: ${shelf.name} refilled`, at);
        return;
      }
      for (const key of tracked) {
        const stateBefore = compartmentState(was, key);
        const stateAfter = compartmentState(now, key);
        if (stateBefore === "filled" && stateAfter === "empty") {
          push("compartment-emptied", "info", `${box.name}: ${shelf.name} ${describeCompartment(shelf, key)} emptied`, at);
        } else if (stateBefore === "empty" && stateAfter === "filled") {
          push("compartment-refilled", "info", `${box.name}: ${shelf.name} ${describeCompartment(shelf, key)} refilled`, at);
        }
      }
    });
  }

  // Newest first; for the same timestamp, the event recorded later comes first.
  return events
    .map((event, order) => ({ event, order }))
    .sort((a, b) => b.event.at - a.event.at || b.order - a.order)
    .map(({ event }) => event);
}

function medianSpacing(readings: readonly TelemetrySnapshot[]): number {
  if (readings.length < 2) return 0;
  const gaps = readings.slice(1).map((reading, i) => reading.recordedAt - readings[i].recordedAt).sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}
