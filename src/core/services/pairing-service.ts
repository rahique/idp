import { parsePairingCode } from "../domain/pairing";
import { AppError } from "../errors/app-error";
import type { DeviceRegistry, SecretHasher } from "../ports/devices";

export interface PairingResult {
  deviceId: string;
}

/**
 * Links a physical box to a user account. Depends only on ports, so it runs
 * the same against Firebase or an in-memory test double.
 */
export class PairingService {
  constructor(
    private readonly registry: DeviceRegistry,
    private readonly hasher: SecretHasher,
  ) {}

  async pair(rawCode: string, ownerUid: string): Promise<PairingResult> {
    const code = parsePairingCode(rawCode);
    if (!code) throw new AppError("VALIDATION", "That pairing code is not in the expected format.");

    const claim = await this.registry.findClaim(code.deviceId);
    // Same message for "unknown device" and "wrong secret" so codes can't be probed.
    if (!claim || !this.hasher.verify(code.secret, claim.secretHash)) {
      throw new AppError("NOT_FOUND", "No box matches that pairing code.");
    }

    if (claim.ownerUid === ownerUid) return { deviceId: code.deviceId };
    if (claim.ownerUid !== null) throw new AppError("CONFLICT", "This box is already paired to another account.");

    const assigned = await this.registry.assignOwner(code.deviceId, ownerUid);
    if (!assigned) throw new AppError("CONFLICT", "This box is already paired to another account.");

    return { deviceId: code.deviceId };
  }
}
