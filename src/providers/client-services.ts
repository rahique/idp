import { createDefaultAlertEngine, type AlertEngine } from "@/core/alerts/alert-engine";
import type { BoxRepository } from "@/core/ports/boxes";
import type { BoxPairing } from "@/core/ports/pairing";
import type { PreferencesRepository } from "@/core/ports/preferences";
import type { TelemetryHistory, TelemetryStream } from "@/core/ports/telemetry";
import { LocalStorageBoxRepository } from "@/infrastructure/browser/local-storage-box-repository";
import { LocalStoragePreferencesRepository } from "@/infrastructure/browser/local-storage-preferences-repository";
import { DeviceApi } from "@/infrastructure/device/device-api";
import { DevicePairing } from "@/infrastructure/device/device-pairing";
import { DeviceTelemetryRepository } from "@/infrastructure/device/device-telemetry-repository";
import { HttpBoxPairing } from "@/infrastructure/http/http-box-pairing";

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

const DEVICE_STORAGE_PREFIX = "idp-fridge:device";

/** Live data from one ESP32 on the local network; boxes and preferences kept in this browser. */
export function createDeviceServices(deviceUrl: string): ClientServices {
  const api = new DeviceApi(deviceUrl);
  const boxes = new LocalStorageBoxRepository(`${DEVICE_STORAGE_PREFIX}:boxes`);
  return {
    boxes,
    telemetry: new DeviceTelemetryRepository(api),
    pairing: new DevicePairing(api, boxes),
    preferences: new LocalStoragePreferencesRepository(`${DEVICE_STORAGE_PREFIX}:preferences`),
    alerts: createDefaultAlertEngine(),
  };
}

export async function createFirebaseServices(
  uid: string,
  getIdToken: () => Promise<string | null>,
): Promise<ClientServices> {
  // Dynamic imports keep the Firebase SDK out of the bundle in device mode.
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
