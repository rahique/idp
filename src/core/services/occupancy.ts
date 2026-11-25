import type { Shelf } from "../domain/shelf";
import { compartmentName, trackedCompartmentKeys } from "../domain/shelf-grid";
import type { ShelfReading, ShelfState } from "../domain/telemetry";

/**
 * How a shelf's occupancy is read:
 *   "compartment" – the device reports each compartment separately
 *   "shelf"       – the device has one sensor for the whole shelf, so tracked
 *                   compartments share the shelf's state
 */
export type OccupancySource = "compartment" | "shelf";

export function occupancySource(reading: ShelfReading): OccupancySource {
  return Object.keys(reading.compartments).length > 0 ? "compartment" : "shelf";
}

/** State of one compartment; "unknown" when nothing was reported for it. */
export function compartmentState(reading: ShelfReading, key: string): ShelfState {
  return occupancySource(reading) === "compartment" ? (reading.compartments[key] ?? "unknown") : reading.state;
}

export interface ShelfOccupancy {
  source: OccupancySource;
  /** No compartment is tracked: show nothing, raise nothing. */
  ignored: boolean;
  /** Overall state of the tracked compartments. */
  state: ShelfState;
  /** Tracked compartments that are empty (per-compartment sensing only). */
  emptyKeys: string[];
  trackedCount: number;
}

/**
 * Summarises a shelf from its tracked compartments only. Empty if any tracked
 * compartment is empty, filled if all are filled, otherwise unknown.
 */
export function summarizeShelf(shelf: Shelf, reading: ShelfReading): ShelfOccupancy {
  const tracked = trackedCompartmentKeys(shelf.grid);
  const source = occupancySource(reading);
  if (tracked.length === 0) {
    return { source, ignored: true, state: "unknown", emptyKeys: [], trackedCount: 0 };
  }
  if (source === "shelf") {
    return { source, ignored: false, state: reading.state, emptyKeys: [], trackedCount: tracked.length };
  }
  const states = tracked.map((key) => compartmentState(reading, key));
  const emptyKeys = tracked.filter((_, index) => states[index] === "empty");
  const state: ShelfState = emptyKeys.length > 0 ? "empty" : states.every((s) => s === "filled") ? "filled" : "unknown";
  return { source, ignored: false, state, emptyKeys, trackedCount: tracked.length };
}

/** "B3 (Milk)" or just "B3". */
export function describeCompartment(shelf: Shelf, key: string): string {
  const [row, column] = key.split("-").map(Number);
  const label = shelf.grid.labels[key];
  return `${compartmentName(row, column)}${label ? ` (${label})` : ""}`;
}
