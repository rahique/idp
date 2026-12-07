import type { Box } from "../domain/box";
import type { BoxSetup } from "../domain/pairing";

/**
 * Client-side port for linking and unlinking boxes. In Firebase mode this
 * calls our API (the claim must be checked server-side); in device mode the
 * board on the local network checks the code itself.
 */
export interface BoxPairing {
  pair(code: string, setup: BoxSetup): Promise<{ boxId: string }>;
  unpair(boxId: string): Promise<void>;
}

/** Server-side port: stores box configuration on the owner's account. */
export interface BoxStore {
  /** Creates the box unless it already exists (re-pairing keeps the old settings). */
  createIfMissing(ownerUid: string, box: Box): Promise<void>;
  remove(ownerUid: string, boxId: string): Promise<void>;
}

/** Server-side port: limits how often a key (e.g. a user) may attempt an action. */
export interface RateLimiter {
  /** Records one attempt; returns false if the key is over its limit. */
  consume(key: string): Promise<boolean>;
}
