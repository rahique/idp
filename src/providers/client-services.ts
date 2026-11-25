import { createDefaultAlertEngine, type AlertEngine } from "@/core/alerts/alert-engine";
import type { BoxRepository } from "@/core/ports/boxes";
import type { TelemetryHistory, TelemetryStream } from "@/core/ports/telemetry";
import { MockBoxRepository } from "@/infrastructure/mock/mock-box-repository";
import { MockTelemetryRepository } from "@/infrastructure/mock/mock-telemetry-repository";

/**
 * Client-side composition root: the only place that decides which concrete
 * adapters the UI gets. Components ask for interfaces via `useServices()`.
 */
export interface ClientServices {
  boxes: BoxRepository;
  telemetry: TelemetryStream & TelemetryHistory;
  alerts: AlertEngine;
}

export function createMockServices(): ClientServices {
  return {
    boxes: new MockBoxRepository(),
    telemetry: new MockTelemetryRepository(),
    alerts: createDefaultAlertEngine(),
  };
}

export async function createFirebaseServices(uid: string): Promise<ClientServices> {
  // Dynamic imports keep the Firebase SDK out of the bundle in mock mode.
  const [{ getClientDatabase }, { RtdbBoxRepository }, { RtdbTelemetryRepository }] = await Promise.all([
    import("@/lib/firebase/client"),
    import("@/infrastructure/rtdb/rtdb-box-repository"),
    import("@/infrastructure/rtdb/rtdb-telemetry-repository"),
  ]);
  const db = getClientDatabase();
  return {
    boxes: new RtdbBoxRepository(db, uid),
    telemetry: new RtdbTelemetryRepository(db),
    alerts: createDefaultAlertEngine(),
  };
}
