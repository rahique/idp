import { z } from "zod";
import type { DeviceTemperatureWarning, ShelfState, TelemetrySnapshot } from "@/core/domain/telemetry";
import { fromRawTimestamp } from "./paths";

/**
 * Adapter between the ESP32's raw payload and the domain model.
 *
 * PROVISIONAL field names. Expected payload today (one shelf sensor):
 *   { temperature: 4.2, doorOpen: false, shelfFilled: true, tempWarning: "none", timestamp: 1795600000 }
 * Multi-shelf firmware may send `shelvesFilled: [true, false]` instead (slot order).
 */
const rawTelemetrySchema = z.object({
  temperature: z.number().nullable().optional(),
  doorOpen: z.boolean().optional(),
  shelfFilled: z.boolean().optional(),
  shelvesFilled: z.array(z.boolean().nullable()).optional(),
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
    door: data.doorOpen === undefined ? "unknown" : data.doorOpen ? "open" : "closed",
    shelves: (data.shelvesFilled ?? (data.shelfFilled === undefined ? [] : [data.shelfFilled])).map(
      (filled): ShelfState => (filled === null ? "unknown" : filled ? "filled" : "empty"),
    ),
    deviceWarning: data.tempWarning ? WARNING_MAP[data.tempWarning] : "none",
    recordedAt: fromRawTimestamp(data.timestamp),
  };
}
