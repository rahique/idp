import type { Box } from "@/core/domain/box";
import type { ConnectionStatus, TemperatureStatus } from "@/core/domain/status";
import type { TelemetrySnapshot } from "@/core/domain/telemetry";
import { evaluateConnection } from "@/core/services/connection-status";
import { evaluateBoxTemperature } from "@/core/services/temperature-status";

/** Everything a box card needs, derived in one place so cards stay presentational. */
export interface BoxViewModel {
  box: Box;
  snapshot: TelemetrySnapshot | null;
  temperatureStatus: TemperatureStatus;
  /** The temperature to show next to the status: the probe out of range, else the warmest. */
  temperatureC: number | null;
  connection: ConnectionStatus;
}

export function toBoxViewModel(box: Box, snapshot: TelemetrySnapshot | null, now: number): BoxViewModel {
  const temperature = evaluateBoxTemperature(snapshot, box.thresholds);
  return {
    box,
    snapshot,
    temperatureStatus: temperature.status,
    temperatureC: temperature.temperatureC,
    connection: evaluateConnection(snapshot?.recordedAt ?? null, now),
  };
}
