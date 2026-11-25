import "server-only";
import type { Database } from "firebase-admin/database";
import { z } from "zod";
import type { DeviceClaim, DeviceRegistry } from "@/core/ports/devices";
import { rtdbPaths } from "./paths";

const storedClaimSchema = z.object({
  secretHash: z.string(),
  ownerUid: z.string().nullable().optional(),
});

/** Device claims are only reachable through the Admin SDK; the security rules deny client access. */
export class AdminDeviceRegistry implements DeviceRegistry {
  constructor(private readonly db: Database) {}

  async findClaim(deviceId: string): Promise<DeviceClaim | null> {
    const snap = await this.db.ref(rtdbPaths.claim(deviceId)).get();
    const parsed = storedClaimSchema.safeParse(snap.val());
    if (!parsed.success) return null;
    return { deviceId, secretHash: parsed.data.secretHash, ownerUid: parsed.data.ownerUid ?? null };
  }

  async assignOwner(deviceId: string, ownerUid: string): Promise<boolean> {
    const result = await this.db.ref(`${rtdbPaths.claim(deviceId)}/ownerUid`).transaction((current) => {
      if (current === null || current === ownerUid) return ownerUid;
      return undefined; // abort: someone else owns it
    });
    return result.committed;
  }

  async releaseOwner(deviceId: string, ownerUid: string): Promise<void> {
    await this.db.ref(`${rtdbPaths.claim(deviceId)}/ownerUid`).transaction((current) => {
      if (current === ownerUid) return null; // delete the field
      return undefined; // abort: no longer ours
    });
  }
}
