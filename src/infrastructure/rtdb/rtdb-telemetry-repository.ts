import {
  endAt,
  get,
  onValue,
  orderByChild,
  query,
  ref,
  startAt,
  type Database,
} from "firebase/database";
import type { TelemetrySnapshot, TimeRange } from "@/core/domain/telemetry";
import type { Observer, TelemetryHistory, TelemetryStream, Unsubscribe } from "@/core/ports/telemetry";
import { READING_TIMESTAMP_KEY, rtdbPaths, toRawTimestamp } from "./paths";
import { mapRawTelemetry } from "./telemetry-mapper";

/** Reads what the ESP32 writes. The box ID is the device ID (see decision.md). */
export class RtdbTelemetryRepository implements TelemetryStream, TelemetryHistory {
  constructor(private readonly db: Database) {}

  subscribeLatest(boxId: string, observer: Observer<TelemetrySnapshot | null>): Unsubscribe {
    return onValue(
      ref(this.db, rtdbPaths.latest(boxId)),
      (snap) => observer.next(snap.exists() ? mapRawTelemetry(boxId, snap.val()) : null),
      (error) => observer.error?.(error),
    );
  }

  async getHistory(boxId: string, range: TimeRange): Promise<TelemetrySnapshot[]> {
    // Requires ".indexOn": ["timestamp"] on readings (database.rules.json).
    const historyQuery = query(
      ref(this.db, rtdbPaths.readings(boxId)),
      orderByChild(READING_TIMESTAMP_KEY),
      startAt(toRawTimestamp(range.from)),
      endAt(toRawTimestamp(range.to)),
    );
    const snap = await get(historyQuery);
    const results: TelemetrySnapshot[] = [];
    snap.forEach((child) => {
      const mapped = mapRawTelemetry(boxId, child.val());
      if (mapped) results.push(mapped);
    });
    return results.sort((a, b) => a.recordedAt - b.recordedAt);
  }
}
