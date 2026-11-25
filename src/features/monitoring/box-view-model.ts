import type { Box } from "@/core/domain/box";
import type { ConnectionStatus, TemperatureStatus } from "@/core/domain/status";
import type { TelemetrySnapshot } from "@/core/domain/telemetry";
import { evaluateConnection } from "@/core/services/connection-status";
import { evaluateTemperature } from "@/core/services/temperature-status";

/** Everything a box card needs, derived in one place so cards stay presentational. */
export interface BoxViewModel {
  box: Box;
  snapshot: TelemetrySnapshot | null;
  temperatureStatus: TemperatureStatus;
  connection: ConnectionStatus;
}

export function toBoxViewModel(box: Box, snapshot: TelemetrySnapshot | null, now: number): BoxViewModel {
  return {
    box,
    snapshot,
    temperatureStatus: evaluateTemperature(snapshot?.temperatureC ?? null, box.thresholds),
    connection: evaluateConnection(snapshot?.recordedAt ?? null, now),
  };
}
