/**
 * Pairing-code helpers for the provisioning script. Plain JavaScript so the
 * script runs with `node` alone; a unit test checks it stays compatible with
 * the app (src/core/domain/pairing.ts and src/infrastructure/crypto/sha256-hasher.ts).
 */
import { createHash, randomInt } from "node:crypto";

/** No 0/O or 1/I, so codes are easy to read off a label. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const DEVICE_ID_PATTERN = /^[A-Z]+-[A-Z0-9]{4}$/;
export const SECRET_LENGTH = 6;

export function randomChars(length) {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** e.g. "FRIDGE-7K2M"; pass the ESP32's own ID instead when it derives one from its chip. */
export function generateDeviceId(prefix = "FRIDGE") {
  return `${prefix.toUpperCase()}-${randomChars(4)}`;
}

export function generateSecret() {
  return randomChars(SECRET_LENGTH);
}

/** Same hash the server checks (SHA-256 of the upper-cased secret, hex). */
export function hashSecret(secret) {
  return createHash("sha256").update(secret.toUpperCase()).digest("hex");
}

export function pairingCode(deviceId, secret) {
  return `${deviceId}-${secret}`;
}

/**
 * The record stored at deviceClaims/{deviceId}.
 * @param {string} secret
 * @param {string | null} [deviceUid] Firebase Auth UID the ESP32 signs in as.
 */
export function buildClaim(secret, deviceUid = null) {
  return { secretHash: hashSecret(secret), ownerUid: null, ...(deviceUid ? { deviceUid } : {}) };
}
