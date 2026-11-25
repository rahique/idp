import type { Shelf } from "./shelf";

/**
 * Pairing code printed on (or shown by) each box, e.g. "FRIDGE-A1B2-7K9P2Q".
 *
 *   FRIDGE-A1B2   → device ID, derived from the ESP32 chip ID
 *   7K9P2Q        → claim secret (6 chars), proves physical access to the box
 */

export interface PairingCode {
  deviceId: string;
  secret: string;
}

const PAIRING_CODE_PATTERN = /^([A-Z]+-[A-Z0-9]{4})-([A-Z0-9]{6})$/;

export function parsePairingCode(input: string): PairingCode | null {
  const normalized = input.trim().toUpperCase().replace(/\s+/g, "");
  const match = PAIRING_CODE_PATTERN.exec(normalized);
  if (!match) return null;
  return { deviceId: match[1], secret: match[2] };
}

/** What the user sets up while connecting a box. */
export interface BoxSetup {
  name: string;
  shelves?: Shelf[];
}
