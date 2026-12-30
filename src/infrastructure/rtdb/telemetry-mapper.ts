import { z } from "zod";
import type { DeviceTemperatureWarning, ShelfReading, ShelfState, TelemetrySnapshot } from "@/core/domain/telemetry";
import { fromRawTimestamp } from "./paths";

/**
 * Adapter between the ESP32's raw payload and the domain model.
 *
 * PROVISIONAL field names. Expected payload today (one shelf sensor):
 *   { temperature: 4.2, doorOpen: false, shelfFilled: true, tempWarning: "none", timestamp: 1795600000 }
 * Several temperature probes add `temperatures: [4.1, 4.2, null]` (probe order); `temperature` is then the warmest.
 * A DHT22 adds `humidity: 55.2` (%) and `airTemperature: 4.6` (°C).
 * Per-compartment firmware adds `compartmentsFilled: { "0-0": true, "1-2": false }`
 * (keys "row-column", null = no reading) for the first shelf.
 * Multi-shelf firmware may send `shelvesFilled: [true, false]` instead (slot order).
 */
const rawTelemetrySchema = z.object({
  temperature: z.number().nullable().optional(),
  temperatures: z.array(z.number().nullable()).max(16).optional(),
  humidity: z.number().min(0).max(100).nullable().optional().catch(null),
  airTemperature: z.number().nullable().optional(),
  doorOpen: z.boolean().optional(),
  shelfFilled: z.boolean().optional(),
  shelvesFilled: z.array(z.boolean().nullable()).optional(),
  compartmentsFilled: z.record(z.string().regex(/^\d+-\d+$/), z.boolean().nullable()).optional(),
  tempWarning: z.enum(["low", "high", "none"]).optional(),
  timestamp: z.number(),
});

const WARNING_MAP: Record<"low" | "high" | "none", DeviceTemperatureWarning> = {
  low: "too-low",
  high: "too-high",
  none: "none",
};

/** Returns null for payloads that don't match, so one bad write can't break the dashboard. */
export function mapRawTelemetry(boxId: string, raw: unknown): TelemetrySnapshot | null {
  const parsed = rawTelemetrySchema.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;
  return {
    boxId,
    temperatureC: data.temperature ?? null,
    probesC: data.temperatures ?? [],
    humidityPct: data.humidity ?? null,
    airTemperatureC: data.airTemperature ?? null,
    door: data.doorOpen === undefined ? "unknown" : data.doorOpen ? "open" : "closed",
    shelves: toShelfReadings(data),
    deviceWarning: data.tempWarning ? WARNING_MAP[data.tempWarning] : "none",
    recordedAt: fromRawTimestamp(data.timestamp),
  };
}

const toState = (filled: boolean | null | undefined): ShelfState =>
  filled === null || filled === undefined ? "unknown" : filled ? "filled" : "empty";

function toShelfReadings(data: z.infer<typeof rawTelemetrySchema>): ShelfReading[] {
  const states = data.shelvesFilled ?? (data.shelfFilled === undefined ? [] : [data.shelfFilled]);
  const readings: ShelfReading[] = states.map((filled) => ({ state: toState(filled), compartments: {} }));
  if (data.compartmentsFilled) {
    const compartments = Object.fromEntries(
      Object.entries(data.compartmentsFilled).map(([key, filled]) => [key, toState(filled)]),
    );
    readings[0] = { state: readings[0]?.state ?? "unknown", compartments };
  }
  return readings;
}
