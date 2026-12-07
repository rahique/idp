import type { TelemetrySnapshot, TimeRange } from "../domain/telemetry";

/**
 * Ports (interfaces) the application depends on. Concrete adapters live in
 * `infrastructure/` (Realtime Database, ESP32 on the local network). Consumers only import
 * these interfaces: Dependency Inversion.
 *
 * Reading live data and querying history are separate interfaces so a
 * component that only needs one does not depend on the other: Interface
 * Segregation.
 */

export type Unsubscribe = () => void;

export interface Observer<T> {
  next: (value: T) => void;
  error?: (error: Error) => void;
}

export interface TelemetryStream {
  /** Pushes the latest snapshot for a box, then every update after it. */
  subscribeLatest(boxId: string, observer: Observer<TelemetrySnapshot | null>): Unsubscribe;
}

export interface TelemetryHistory {
  getHistory(boxId: string, range: TimeRange): Promise<TelemetrySnapshot[]>;
}
