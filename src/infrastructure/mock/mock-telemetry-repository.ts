import type { TelemetrySnapshot, TimeRange } from "@/core/domain/telemetry";
import type { Observer, TelemetryHistory, TelemetryStream, Unsubscribe } from "@/core/ports/telemetry";
import { mockSnapshotAt } from "./mock-data";

const LIVE_INTERVAL_MS = 5_000;
const MAX_HISTORY_POINTS = 500;

/** DEVELOPMENT ONLY. Same interfaces as the Realtime Database adapter (Liskov substitution). */
export class MockTelemetryRepository implements TelemetryStream, TelemetryHistory {
  subscribeLatest(boxId: string, observer: Observer<TelemetrySnapshot | null>): Unsubscribe {
    const emit = () => observer.next(mockSnapshotAt(boxId, Date.now()));
    emit();
    const timer = setInterval(emit, LIVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }

  async getHistory(boxId: string, range: TimeRange): Promise<TelemetrySnapshot[]> {
    const step = Math.max(60_000, Math.ceil((range.to - range.from) / MAX_HISTORY_POINTS));
    const points: TelemetrySnapshot[] = [];
    for (let at = range.from; at <= range.to; at += step) points.push(mockSnapshotAt(boxId, at));
    return points;
  }
}
