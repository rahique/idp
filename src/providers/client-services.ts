import { createDefaultAlertEngine, type AlertEngine } from "@/core/alerts/alert-engine";
import type { BoxRepository } from "@/core/ports/boxes";
import type { BoxPairing } from "@/core/ports/pairing";
import type { PreferencesRepository } from "@/core/ports/preferences";
import type { TelemetryHistory, TelemetryStream } from "@/core/ports/telemetry";
import { LocalStoragePreferencesRepository } from "@/infrastructure/browser/local-storage-preferences-repository";
import { HttpBoxPairing } from "@/infrastructure/http/http-box-pairing";
import { MockBoxPairing } from "@/infrastructure/mock/mock-box-pairing";
import { MockBoxRepository } from "@/infrastructure/mock/mock-box-repository";
import { MockTelemetryRepository } from "@/infrastructure/mock/mock-telemetry-repository";

/**
 * Client-side composition root: the only place that decides which concrete
 * adapters the UI gets. Components ask for interfaces via `useServices()`.
 */
export interface ClientServices {
  boxes: BoxRepository;
  telemetry: TelemetryStream & TelemetryHistory;
  pairing: BoxPairing;
  preferences: PreferencesRepository;
  alerts: AlertEngine;
}

const DEMO_STORAGE_PREFIX = "idp-fridge:demo";

export function createMockServices(): ClientServices {
  const boxes = new MockBoxRepository(`${DEMO_STORAGE_PREFIX}:boxes`);
  return {
    boxes,
    telemetry: new MockTelemetryRepository(),
    pairing: new MockBoxPairing(boxes),
    preferences: new LocalStoragePreferencesRepository(`${DEMO_STORAGE_PREFIX}:preferences`),
    alerts: createDefaultAlertEngine(),
  };
}

export async function createFirebaseServices(
  uid: string,
  getIdToken: () => Promise<string | null>,
): Promise<ClientServices> {
  // Dynamic imports keep the Firebase SDK out of the bundle in mock mode.
  const [{ getClientDatabase }, { RtdbBoxRepository }, { RtdbTelemetryRepository }, { RtdbPreferencesRepository }] =
    await Promise.all([
      import("@/lib/firebase/client"),
      import("@/infrastructure/rtdb/rtdb-box-repository"),
      import("@/infrastructure/rtdb/rtdb-telemetry-repository"),
      import("@/infrastructure/rtdb/rtdb-preferences-repository"),
    ]);
  const db = getClientDatabase();
  return {
    boxes: new RtdbBoxRepository(db, uid),
    telemetry: new RtdbTelemetryRepository(db),
    pairing: new HttpBoxPairing(getIdToken),
    preferences: new RtdbPreferencesRepository(db, uid),
    alerts: createDefaultAlertEngine(),
  };
}
