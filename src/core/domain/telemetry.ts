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

/**
 * Occupancy reported for one shelf. Firmware with a single shelf sensor fills
 * only `state`; firmware with a sensor per compartment also fills
 * `compartments`, keyed "row-column".
 */
export interface ShelfReading {
  state: ShelfState;
  compartments: Record<string, ShelfState>;
}

/** Warning raised by the device itself, if the firmware reports one. */
export type DeviceTemperatureWarning = "too-low" | "too-high" | "none";

export interface TelemetrySnapshot {
  boxId: string;
  /** Temperature in degrees Celsius; `null` when the sensor reported nothing. With several probes, the warmest. */
  temperatureC: number | null;
  /** Every probe in the box, in the device's order (probe 1 first); `null` = that probe gave no reading. Empty with one sensor. */
  probesC: (number | null)[];
  /** Relative humidity in the box (0-100 %); `null` without a humidity sensor. */
  humidityPct: number | null;
  /** The humidity sensor's own air temperature. Shown only: alerts use `temperatureC` and `probesC`. */
  airTemperatureC: number | null;
  door: DoorState;
  /** Occupancy per shelf slot (index 0 = first shelf). */
  shelves: ShelfReading[];
  deviceWarning: DeviceTemperatureWarning;
  /** When the sensor took the reading (epoch milliseconds). */
  recordedAt: number;
}

const NO_READING: ShelfReading = { state: "unknown", compartments: {} };

export function shelfReadingAt(snapshot: TelemetrySnapshot | null, slot: number): ShelfReading {
  return snapshot?.shelves[slot] ?? NO_READING;
}

export type TimeRangePreset = "1h" | "24h" | "7d" | "30d";

export interface TimeRange {
  from: number;
  to: number;
}
