import { formatTemperature } from "../services/units";
import { evaluateConnection, DEFAULT_STALE_AFTER_MS } from "../services/connection-status";
import { evaluateTemperature } from "../services/temperature-status";
import type { AlertContext, AlertRule } from "./alert-rule";

/**
 * A breach counts if either the dashboard's thresholds or the device's own
 * warning flag says so. The device may have thresholds of its own.
 */
export class TemperatureHighRule implements AlertRule {
  evaluate({ box, snapshot }: AlertContext) {
    const breached =
      evaluateTemperature(snapshot.temperatureC, box.thresholds) === "too-high" ||
      snapshot.deviceWarning === "too-high";
    if (!breached) return null;
    return {
      type: "temperature-high" as const,
      boxId: box.id,
      severity: "critical" as const,
      message: `${box.name} is too warm (${formatTemperature(snapshot.temperatureC)}, max ${formatTemperature(box.thresholds.maxC)})`,
      triggeredAt: snapshot.recordedAt,
    };
  }
}

export class TemperatureLowRule implements AlertRule {
  evaluate({ box, snapshot }: AlertContext) {
    const breached =
      evaluateTemperature(snapshot.temperatureC, box.thresholds) === "too-low" ||
      snapshot.deviceWarning === "too-low";
    if (!breached) return null;
    return {
      type: "temperature-low" as const,
      boxId: box.id,
      severity: "warning" as const,
      message: `${box.name} is too cold (${formatTemperature(snapshot.temperatureC)}, min ${formatTemperature(box.thresholds.minC)})`,
      triggeredAt: snapshot.recordedAt,
    };
  }
}

export class DoorOpenRule implements AlertRule {
  evaluate({ box, snapshot }: AlertContext) {
    if (snapshot.door !== "open") return null;
    return {
      type: "door-open" as const,
      boxId: box.id,
      severity: "warning" as const,
      message: `${box.name}: door is open`,
      triggeredAt: snapshot.recordedAt,
    };
  }
}

export class ShelfEmptyRule implements AlertRule {
  evaluate({ box, snapshot }: AlertContext) {
    if (snapshot.shelf !== "empty") return null;
    return {
      type: "shelf-empty" as const,
      boxId: box.id,
      severity: "info" as const,
      message: `${box.name}: shelf is empty`,
      triggeredAt: snapshot.recordedAt,
    };
  }
}

export class DeviceOfflineRule implements AlertRule {
  constructor(private readonly staleAfterMs: number = DEFAULT_STALE_AFTER_MS) {}

  evaluate({ box, snapshot, now }: AlertContext) {
    if (evaluateConnection(snapshot.recordedAt, now, this.staleAfterMs) !== "offline") return null;
    return {
      type: "device-offline" as const,
      boxId: box.id,
      severity: "critical" as const,
      message: `${box.name}: no data from ${box.deviceId}`,
      triggeredAt: snapshot.recordedAt,
    };
  }
}
