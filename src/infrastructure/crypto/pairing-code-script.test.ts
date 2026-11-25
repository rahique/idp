import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { parsePairingCode } from "@/core/domain/pairing";
// The provisioning script's helpers (plain JS, run with node).
import { buildClaim, generateDeviceId, generateSecret, pairingCode } from "../../../scripts/lib/pairing-code.mjs";
import { sha256Hasher } from "./sha256-hasher";

describe("provisioning script stays compatible with the app", () => {
  it("issues codes the dashboard accepts", () => {
    for (let i = 0; i < 50; i++) {
      const deviceId = generateDeviceId();
      const secret = generateSecret();
      expect(parsePairingCode(pairingCode(deviceId, secret))).toEqual({ deviceId, secret });
    }
  });

  it("stores the hash the server verifies", () => {
    const secret = generateSecret();
    const claim = buildClaim(secret);
    expect(claim.ownerUid).toBeNull();
    expect(sha256Hasher.verify(secret, claim.secretHash)).toBe(true);
    expect(sha256Hasher.verify(secret.toLowerCase(), claim.secretHash)).toBe(true);
  });

  it("includes the device's Firebase UID when given", () => {
    expect(buildClaim("ABC234", "esp32-uid")).toMatchObject({ deviceUid: "esp32-uid" });
    expect(buildClaim("ABC234")).not.toHaveProperty("deviceUid");
  });
});
