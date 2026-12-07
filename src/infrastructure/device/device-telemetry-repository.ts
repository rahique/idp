import type { TelemetrySnapshot, TimeRange } from "@/core/domain/telemetry";
import type { Observer, TelemetryHistory, TelemetryStream, Unsubscribe } from "@/core/ports/telemetry";
import { mapRawTelemetry } from "../rtdb/telemetry-mapper";
import type { DeviceApi } from "./device-api";

const POLL_INTERVAL_MS = 2_000;

/**
 * Reads telemetry straight from one ESP32 on the local network.
 * Same interfaces and payload mapper as the Realtime Database adapter, so the
 * dashboard behaves the same. Only the box whose ID is the board's ID gets data.
 */
export class DeviceTelemetryRepository implements TelemetryStream, TelemetryHistory {
  constructor(
    private readonly api: DeviceApi,
    private readonly pollIntervalMs = POLL_INTERVAL_MS,
  ) {}

  subscribeLatest(boxId: string, observer: Observer<TelemetrySnapshot | null>): Unsubscribe {
    let stopped = false;
    let received = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const { deviceId, reading } = await this.api.latest();
        if (stopped) return;
        received = true;
        observer.next(deviceId === boxId ? mapRawTelemetry(boxId, reading) : null);
      } catch (error) {
        // Before the first answer, report it so the page shows why nothing loads. After that,
        // keep the last reading: its age turns the box Offline (decision.md D-015).
        if (!stopped && !received) observer.error?.(error instanceof Error ? error : new Error(String(error)));
      } finally {
        if (!stopped) timer = setTimeout(poll, this.pollIntervalMs);
      }
    };

    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }

  /** Only what the board still holds in memory (the last few minutes). */
  async getHistory(boxId: string, range: TimeRange): Promise<TelemetrySnapshot[]> {
    const { deviceId, readings } = await this.api.recent();
    if (deviceId !== boxId) return [];
    return readings
      .map((raw) => mapRawTelemetry(boxId, raw))
      .filter((snapshot): snapshot is TelemetrySnapshot => snapshot !== null)
      .filter((snapshot) => snapshot.recordedAt >= range.from && snapshot.recordedAt <= range.to)
      .sort((a, b) => a.recordedAt - b.recordedAt);
  }
}
