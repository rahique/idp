/**
 * Every Realtime Database path the app touches, in one place.
 *
 * PROVISIONAL: the ESP32 project owns the `devices/` subtree and its final
 * format is not known yet. When it is, update this file and
 * `telemetry-mapper.ts`; nothing else should need to change.
 *
 *   devices/{deviceId}/latest              ← ESP32 overwrites on every reading
 *   devices/{deviceId}/readings/{pushId}   ← ESP32 appends history
 *   deviceClaims/{deviceId}                ← pairing secret hash + owner (server only)
 *   users/{uid}/boxes/{boxId}              ← box configuration (dashboard)
 *   users/{uid}/preferences                ← unit and alert categories (dashboard)
 *   rateLimits/{key}                       ← attempt counters (server only)
 */
export const rtdbPaths = {
  latest: (deviceId: string) => `devices/${deviceId}/latest`,
  readings: (deviceId: string) => `devices/${deviceId}/readings`,
  claim: (deviceId: string) => `deviceClaims/${deviceId}`,
  boxes: (uid: string) => `users/${uid}/boxes`,
  box: (uid: string, boxId: string) => `users/${uid}/boxes/${boxId}`,
  preferences: (uid: string) => `users/${uid}/preferences`,
  /** Keys may not contain . # $ [ ] / in the Realtime Database. */
  rateLimit: (key: string) => `rateLimits/${key.replace(/[.#$[\]/]/g, "_")}`,
} as const;

/** Child key in a reading that holds its timestamp, used for range queries. */
export const READING_TIMESTAMP_KEY = "timestamp";

/** The firmware's timestamp unit (PROVISIONAL: confirm with the ESP32 project). */
export const RAW_TIMESTAMP_UNIT: "s" | "ms" = "s";

export function toRawTimestamp(epochMs: number): number {
  return RAW_TIMESTAMP_UNIT === "s" ? Math.floor(epochMs / 1000) : epochMs;
}

export function fromRawTimestamp(raw: number): number {
  return RAW_TIMESTAMP_UNIT === "s" ? raw * 1000 : raw;
}
