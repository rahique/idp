/** Server-side ports used when a user pairs a box with a pairing code. */

export interface DeviceClaim {
  deviceId: string;
  /** Hash of the claim secret, written when the device was provisioned. */
  secretHash: string;
  ownerUid: string | null;
}

export interface DeviceRegistry {
  findClaim(deviceId: string): Promise<DeviceClaim | null>;
  /**
   * Atomically assigns the owner. Returns false if another user claimed the
   * device first.
   */
  assignOwner(deviceId: string, ownerUid: string): Promise<boolean>;
  /** Clears the owner if it is still `ownerUid`. */
  releaseOwner(deviceId: string, ownerUid: string): Promise<void>;
}

export interface SecretHasher {
  hash(secret: string): string;
  verify(secret: string, hash: string): boolean;
}

export interface Clock {
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };
