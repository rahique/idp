import { describe, expect, it } from "vitest";
import type { Box } from "../domain/box";
import type { DeviceClaim, DeviceRegistry, SecretHasher } from "../ports/devices";
import type { BoxStore, RateLimiter } from "../ports/pairing";
import { createGrid } from "../domain/shelf-grid";
import { PairingService } from "./pairing-service";

const CODE = "FRIDGE-A1B2-7K9P2Q";
const hasher: SecretHasher = { hash: (s) => `h:${s}`, verify: (s, h) => h === `h:${s}` };

function setup(ownerUid: string | null, { assignSucceeds = true, allow = true, exists = true } = {}) {
  let claim: DeviceClaim | null = exists ? { deviceId: "FRIDGE-A1B2", secretHash: "h:7K9P2Q", ownerUid } : null;
  const created: Array<{ uid: string; box: Box }> = [];
  const removed: string[] = [];

  const registry: DeviceRegistry = {
    findClaim: async () => claim,
    assignOwner: async (_id, uid) => {
      if (!assignSucceeds) return false;
      claim = { ...claim!, ownerUid: uid };
      return true;
    },
    releaseOwner: async () => {
      claim = { ...claim!, ownerUid: null };
    },
  };
  const boxes: BoxStore = {
    createIfMissing: async (uid, box) => void created.push({ uid, box }),
    remove: async (_uid, id) => void removed.push(id),
  };
  const rateLimiter: RateLimiter = { consume: async () => allow };
  const service = new PairingService({ registry, hasher, boxes, rateLimiter, clock: { now: () => 42 } });
  return { service, created, removed, getClaim: () => claim };
}

describe("PairingService.pair", () => {
  it("claims an unowned device and creates its box", async () => {
    const t = setup(null);
    await expect(t.service.pair(CODE, "u1", { name: " Medicine Fridge " })).resolves.toEqual({ boxId: "FRIDGE-A1B2" });
    expect(t.getClaim()?.ownerUid).toBe("u1");
    expect(t.created).toMatchObject([{ uid: "u1", box: { id: "FRIDGE-A1B2", name: "Medicine Fridge", createdAt: 42 } }]);
  });

  it("falls back to the device ID when no name is given", async () => {
    const t = setup(null);
    await t.service.pair(CODE, "u1", { name: "  " });
    expect(t.created[0].box.name).toBe("FRIDGE-A1B2");
  });

  it("stores the shelf set up while connecting, or a default shelf", async () => {
    const t = setup(null);
    const shelf = { id: "shelf-1", name: "Top", contents: "Insulin", capacity: 12, notes: "", monitorOccupancy: false, grid: createGrid(1, 4) };
    await t.service.pair(CODE, "u1", { name: "x", shelves: [shelf] });
    expect(t.created[0].box.shelves).toEqual([shelf]);

    const d = setup(null);
    await d.service.pair(CODE, "u1", { name: "x" });
    expect(d.created[0].box.shelves).toMatchObject([{ id: "shelf-1", monitorOccupancy: true }]);
  });

  it("is idempotent for the current owner", async () => {
    const t = setup("u1");
    await expect(t.service.pair(CODE, "u1", { name: "x" })).resolves.toEqual({ boxId: "FRIDGE-A1B2" });
  });

  it.each([
    ["wrong secret", "FRIDGE-A1B2-000000", setup(null)],
    ["unknown device", CODE, setup(null, { exists: false })],
  ])("reports %s as not found", async (_label, code, t) => {
    await expect(t.service.pair(code, "u1", { name: "x" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(t.created).toEqual([]);
  });

  it("rejects a malformed code", async () => {
    await expect(setup(null).service.pair("nope", "u1", { name: "x" })).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("rejects a device owned by someone else", async () => {
    await expect(setup("u2").service.pair(CODE, "u1", { name: "x" })).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects when another user wins the race", async () => {
    const t = setup(null, { assignSucceeds: false });
    await expect(t.service.pair(CODE, "u1", { name: "x" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(t.created).toEqual([]);
  });

  it("stops before checking the code when rate limited", async () => {
    await expect(setup(null, { allow: false }).service.pair(CODE, "u1", { name: "x" })).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });
});

describe("PairingService.unpair", () => {
  it("removes the box and frees the device", async () => {
    const t = setup("u1");
    await t.service.unpair("FRIDGE-A1B2", "u1");
    expect(t.removed).toEqual(["FRIDGE-A1B2"]);
    expect(t.getClaim()?.ownerUid).toBeNull();
  });

  it("refuses to unpair someone else's device", async () => {
    const t = setup("u2");
    await expect(t.service.unpair("FRIDGE-A1B2", "u1")).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(t.removed).toEqual([]);
  });

  it("still removes a stale box entry when the claim no longer exists", async () => {
    const t = setup(null, { exists: false });
    await t.service.unpair("FRIDGE-A1B2", "u1");
    expect(t.removed).toEqual(["FRIDGE-A1B2"]);
  });
});
