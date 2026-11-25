/**
 * Telemetry domain model.
 *
 * This is the shape the dashboard works with, independent of how the ESP32
 * writes to Firebase. Raw database payloads are translated into these types by
 * a mapper in the infrastructure layer (see `infrastructure/rtdb/telemetry-mapper.ts`),
 * so a change to the firmware's data format only touches that mapper.
 */

export type DoorState = "open" | "closed" | "unknown";

export type ShelfState = "filled" | "empty" | "unknown";

/** Warning raised by the device itself, if the firmware reports one. */
export type DeviceTemperatureWarning = "too-low" | "too-high" | "none";

export interface TelemetrySnapshot {
  boxId: string;
  /** Temperature in degrees Celsius; `null` when the sensor reported nothing. */
  temperatureC: number | null;
  door: DoorState;
  /** Occupancy per shelf sensor slot (index 0 = first shelf). */
  shelves: ShelfState[];
  deviceWarning: DeviceTemperatureWarning;
  /** When the sensor took the reading (epoch milliseconds). */
  recordedAt: number;
}

export function shelfStateAt(snapshot: TelemetrySnapshot | null, slot: number): ShelfState {
  return snapshot?.shelves[slot] ?? "unknown";
}

export type TimeRangePreset = "1h" | "24h" | "7d" | "30d";

export interface TimeRange {
  from: number;
  to: number;
}
