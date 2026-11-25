import { describe, expect, it } from "vitest";
import { createDefaultAlertEngine } from "./alerts/alert-engine";
import type { Box } from "./domain/box";
import { parsePairingCode } from "./domain/pairing";
import type { TelemetrySnapshot } from "./domain/telemetry";
import type { DeviceClaim, DeviceRegistry, SecretHasher } from "./ports/devices";
import { evaluateConnection } from "./services/connection-status";
import { PairingService } from "./services/pairing-service";
import { evaluateTemperature } from "./services/temperature-status";
import { formatTemperature } from "./services/units";

const box: Box = {
  id: "box-1",
  name: "Medicine Fridge",
  description: "",
  location: "Lab",
  deviceId: "FRIDGE-A1B2",
  thresholds: { minC: 2, maxC: 8 },
  createdAt: 0,
};

const snapshot = (overrides: Partial<TelemetrySnapshot> = {}): TelemetrySnapshot => ({
  boxId: box.id,
  temperatureC: 5,
  door: "closed",
  shelf: "filled",
  deviceWarning: "none",
  recordedAt: 1_000_000,
  ...overrides,
});

describe("evaluateTemperature", () => {
  it.each([
    [null, "unknown"],
    [1.9, "too-low"],
    [2, "normal"],
    [8, "normal"],
    [8.1, "too-high"],
  ] as const)("%s °C → %s", (temp, expected) => {
    expect(evaluateTemperature(temp, box.thresholds)).toBe(expected);
  });
});

describe("evaluateConnection", () => {
  it("is unknown without any reading", () => expect(evaluateConnection(null, 0)).toBe("unknown"));
  it("is online within the stale window", () => expect(evaluateConnection(0, 60_000, 120_000)).toBe("online"));
  it("is offline after the stale window", () => expect(evaluateConnection(0, 120_001, 120_000)).toBe("offline"));
});

describe("formatTemperature", () => {
  it("formats Celsius and Fahrenheit", () => {
    expect(formatTemperature(4)).toBe("4.0°C");
    expect(formatTemperature(0, "F")).toBe("32.0°F");
    expect(formatTemperature(null)).toBe("--");
  });
});

describe("AlertEngine", () => {
  const engine = createDefaultAlertEngine();
  const now = 1_000_000;

  it("raises nothing for a healthy box", () => {
    expect(engine.evaluate({ box, snapshot: snapshot(), now })).toEqual([]);
  });

  it("raises every matching condition", () => {
    const types = engine
      .evaluate({ box, snapshot: snapshot({ temperatureC: 12, door: "open", shelf: "empty" }), now })
      .map((a) => a.type);
    expect(types).toEqual(["temperature-high", "door-open", "shelf-empty"]);
  });

  it("honours the device's own warning flag", () => {
    const types = engine.evaluate({ box, snapshot: snapshot({ deviceWarning: "too-low" }), now }).map((a) => a.type);
    expect(types).toEqual(["temperature-low"]);
  });

  it("flags a device that stopped reporting", () => {
    const types = engine.evaluate({ box, snapshot: snapshot(), now: now + 10 * 60_000 }).map((a) => a.type);
    expect(types).toEqual(["device-offline"]);
  });
});

describe("parsePairingCode", () => {
  it("parses and normalises a code", () => {
    expect(parsePairingCode(" fridge-a1b2-7k9p2q ")).toEqual({ deviceId: "FRIDGE-A1B2", secret: "7K9P2Q" });
  });
  it("rejects malformed codes", () => {
    expect(parsePairingCode("FRIDGE-A1B2")).toBeNull();
    expect(parsePairingCode("hello")).toBeNull();
  });
});

describe("PairingService", () => {
  const hasher: SecretHasher = { hash: (s) => `h:${s}`, verify: (s, h) => h === `h:${s}` };

  const registryWith = (claim: DeviceClaim | null, assignResult = true): DeviceRegistry & { assigned: string[] } => {
    const assigned: string[] = [];
    return {
      assigned,
      findClaim: async () => claim,
      assignOwner: async (_id, uid) => {
        assigned.push(uid);
        return assignResult;
      },
    };
  };

  const claim = (ownerUid: string | null): DeviceClaim => ({ deviceId: "FRIDGE-A1B2", secretHash: "h:7K9P2Q", ownerUid });

  it("pairs an unclaimed device", async () => {
    const registry = registryWith(claim(null));
    await expect(new PairingService(registry, hasher).pair("FRIDGE-A1B2-7K9P2Q", "u1")).resolves.toEqual({
      deviceId: "FRIDGE-A1B2",
    });
    expect(registry.assigned).toEqual(["u1"]);
  });

  it("is idempotent for the current owner", async () => {
    const registry = registryWith(claim("u1"));
    await new PairingService(registry, hasher).pair("FRIDGE-A1B2-7K9P2Q", "u1");
    expect(registry.assigned).toEqual([]);
  });

  it("rejects a wrong secret as not found", async () => {
    await expect(new PairingService(registryWith(claim(null)), hasher).pair("FRIDGE-A1B2-000000", "u1")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects a device owned by someone else", async () => {
    await expect(new PairingService(registryWith(claim("u2")), hasher).pair("FRIDGE-A1B2-7K9P2Q", "u1")).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("rejects when another user wins the race", async () => {
    await expect(new PairingService(registryWith(claim(null), false), hasher).pair("FRIDGE-A1B2-7K9P2Q", "u1")).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });
});
