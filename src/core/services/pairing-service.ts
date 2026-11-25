import { DEFAULT_THRESHOLDS } from "../domain/box";
import { parsePairingCode, type BoxSetup } from "../domain/pairing";
import { normalizeShelves } from "../domain/shelf";
import { AppError } from "../errors/app-error";
import type { Clock, DeviceRegistry, SecretHasher } from "../ports/devices";
import type { BoxStore, RateLimiter } from "../ports/pairing";

export interface PairingResult {
  boxId: string;
}

export interface PairingDependencies {
  registry: DeviceRegistry;
  hasher: SecretHasher;
  boxes: BoxStore;
  rateLimiter: RateLimiter;
  clock: Clock;
}

const NOT_FOUND_MESSAGE = "No box matches that pairing code.";
const TAKEN_MESSAGE = "This box is already paired to another account.";

/**
 * Links a physical box to a user account and creates its configuration.
 * Depends only on ports, so it runs the same against Firebase or test doubles.
 */
export class PairingService {
  constructor(private readonly deps: PairingDependencies) {}

  async pair(rawCode: string, ownerUid: string, setup: BoxSetup): Promise<PairingResult> {
    if (!(await this.deps.rateLimiter.consume(`pair:${ownerUid}`))) {
      throw new AppError("RATE_LIMITED", "Too many attempts. Wait a few minutes and try again.");
    }

    const code = parsePairingCode(rawCode);
    if (!code) throw new AppError("VALIDATION", "That pairing code is not in the expected format.");

    const claim = await this.deps.registry.findClaim(code.deviceId);
    // Same message for "unknown device" and "wrong secret" so codes can't be probed.
    if (!claim || !this.deps.hasher.verify(code.secret, claim.secretHash)) {
      throw new AppError("NOT_FOUND", NOT_FOUND_MESSAGE);
    }

    if (claim.ownerUid !== null && claim.ownerUid !== ownerUid) throw new AppError("CONFLICT", TAKEN_MESSAGE);
    if (claim.ownerUid === null && !(await this.deps.registry.assignOwner(code.deviceId, ownerUid))) {
      throw new AppError("CONFLICT", TAKEN_MESSAGE);
    }

    await this.deps.boxes.createIfMissing(ownerUid, {
      id: code.deviceId,
      deviceId: code.deviceId,
      name: setup.name.trim() || code.deviceId,
      description: "",
      location: "",
      thresholds: DEFAULT_THRESHOLDS,
      shelves: normalizeShelves(setup.shelves),
      createdAt: this.deps.clock.now(),
    });

    return { boxId: code.deviceId };
  }

  /** Removes the box from the owner's account and frees the device for re-pairing. */
  async unpair(boxId: string, ownerUid: string): Promise<void> {
    const claim = await this.deps.registry.findClaim(boxId);
    if (claim && claim.ownerUid !== null && claim.ownerUid !== ownerUid) {
      throw new AppError("FORBIDDEN", "This box belongs to another account.");
    }
    await this.deps.boxes.remove(ownerUid, boxId);
    if (claim?.ownerUid === ownerUid) await this.deps.registry.releaseOwner(boxId, ownerUid);
  }
}
