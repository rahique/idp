import type { Alert } from "../domain/alert";
import { shelfReadingAt } from "../domain/telemetry";
import { describeCompartment, summarizeShelf } from "../services/occupancy";
import { DEFAULT_STALE_AFTER_MS, evaluateConnection } from "../services/connection-status";
import { evaluateTemperature } from "../services/temperature-status";
import { formatTemperature } from "../services/units";
import type { AlertContext, AlertRule } from "./alert-rule";

/*
 * Box-level rules: temperature, door and connectivity apply to the whole box.
 * Shelf-level rule: occupancy, only for shelves that are monitored.
 */

/**
 * A breach counts if either the dashboard's thresholds or the device's own
 * warning flag says so. The device may have thresholds of its own.
 */
export class TemperatureHighRule implements AlertRule {
  evaluate({ box, snapshot, unit }: AlertContext): Alert[] {
    const breached =
      evaluateTemperature(snapshot.temperatureC, box.thresholds) === "too-high" ||
      snapshot.deviceWarning === "too-high";
    if (!breached) return [];
    return [
      {
        type: "temperature-high",
        boxId: box.id,
        severity: "critical",
        message: `${box.name} is too warm (${formatTemperature(snapshot.temperatureC, unit)}, max ${formatTemperature(box.thresholds.maxC, unit)})`,
        triggeredAt: snapshot.recordedAt,
      },
    ];
  }
}

export class TemperatureLowRule implements AlertRule {
  evaluate({ box, snapshot, unit }: AlertContext): Alert[] {
    const breached =
      evaluateTemperature(snapshot.temperatureC, box.thresholds) === "too-low" ||
      snapshot.deviceWarning === "too-low";
    if (!breached) return [];
    return [
      {
        type: "temperature-low",
        boxId: box.id,
        severity: "warning",
        message: `${box.name} is too cold (${formatTemperature(snapshot.temperatureC, unit)}, min ${formatTemperature(box.thresholds.minC, unit)})`,
        triggeredAt: snapshot.recordedAt,
      },
    ];
  }
}

export class DoorOpenRule implements AlertRule {
  evaluate({ box, snapshot }: AlertContext): Alert[] {
    if (snapshot.door !== "open") return [];
    return [
      {
        type: "door-open",
        boxId: box.id,
        severity: "warning",
        message: `${box.name}: door is open`,
        triggeredAt: snapshot.recordedAt,
      },
    ];
  }
}

/**
 * Shelf occupancy, respecting per-compartment "ignore" settings:
 * - per-compartment sensing: one alert per tracked compartment that is empty
 * - one sensor for the shelf: one alert for the shelf, if any compartment is tracked
 * Ignored compartments never raise anything.
 */
export class ShelfEmptyRule implements AlertRule {
  evaluate({ box, snapshot }: AlertContext): Alert[] {
    return box.shelves.flatMap((shelf, slot): Alert[] => {
      const occupancy = summarizeShelf(shelf, shelfReadingAt(snapshot, slot));
      if (occupancy.ignored || occupancy.state !== "empty") return [];
      const base = {
        type: "shelf-empty" as const,
        boxId: box.id,
        shelfId: shelf.id,
        severity: "info" as const,
        triggeredAt: snapshot.recordedAt,
      };
      if (occupancy.source === "shelf") {
        return [{ ...base, message: `${box.name}: ${shelf.name} is empty${shelf.contents ? ` (${shelf.contents})` : ""}` }];
      }
      return occupancy.emptyKeys.map((key) => ({
        ...base,
        compartmentKey: key,
        message: `${box.name}: ${shelf.name} ${describeCompartment(shelf, key)} is empty`,
      }));
    });
  }
}

export class DeviceOfflineRule implements AlertRule {
  constructor(private readonly staleAfterMs: number = DEFAULT_STALE_AFTER_MS) {}

  evaluate({ box, snapshot, now }: AlertContext): Alert[] {
    if (evaluateConnection(snapshot.recordedAt, now, this.staleAfterMs) !== "offline") return [];
    return [
      {
        type: "device-offline",
        boxId: box.id,
        severity: "critical",
        message: `${box.name}: no data from ${box.deviceId}`,
        triggeredAt: snapshot.recordedAt,
      },
    ];
  }
}
