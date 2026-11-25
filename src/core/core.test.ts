import { describe, expect, it } from "vitest";
import { createDefaultAlertEngine } from "./alerts/alert-engine";
import type { Box } from "./domain/box";
import { parsePairingCode } from "./domain/pairing";
import { createDefaultShelf, normalizeShelves } from "./domain/shelf";
import type { TelemetrySnapshot } from "./domain/telemetry";
import { evaluateConnection } from "./services/connection-status";
import { evaluateTemperature } from "./services/temperature-status";
import { formatTemperature } from "./services/units";

const box: Box = {
  id: "box-1",
  name: "Medicine Fridge",
  description: "",
  location: "Lab",
  deviceId: "FRIDGE-A1B2",
  thresholds: { minC: 2, maxC: 8 },
  shelves: [{ ...createDefaultShelf(), contents: "Insulin" }],
  createdAt: 0,
};

const snapshot = (overrides: Partial<TelemetrySnapshot> = {}): TelemetrySnapshot => ({
  boxId: box.id,
  temperatureC: 5,
  door: "closed",
  shelves: ["filled"],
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
      .evaluate({ box, snapshot: snapshot({ temperatureC: 12, door: "open", shelves: ["empty"] }), now })
      .map((a) => a.type);
    expect(types).toEqual(["temperature-high", "door-open", "shelf-empty"]);
  });

  it("names the shelf and its contents in a shelf alert", () => {
    const [alert] = engine.evaluate({ box, snapshot: snapshot({ shelves: ["empty"] }), now });
    expect(alert).toMatchObject({ type: "shelf-empty", shelfId: "shelf-1", message: "Medicine Fridge: Shelf 1 is empty (Insulin)" });
  });

  it("ignores an empty shelf whose signal is turned off, but still alerts on door and temperature", () => {
    const ignored = { ...box, shelves: [{ ...box.shelves[0], monitorOccupancy: false }] };
    const types = engine
      .evaluate({ box: ignored, snapshot: snapshot({ temperatureC: 12, door: "open", shelves: ["empty"] }), now })
      .map((a) => a.type);
    expect(types).toEqual(["temperature-high", "door-open"]);
  });

  it("treats a missing shelf reading as unknown, not empty", () => {
    expect(engine.evaluate({ box, snapshot: snapshot({ shelves: [] }), now })).toEqual([]);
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

describe("normalizeShelves", () => {
  it("gives a box without shelves a default one", () => {
    expect(normalizeShelves(undefined)).toEqual([createDefaultShelf()]);
    expect(normalizeShelves([])).toEqual([createDefaultShelf()]);
  });

  it("caps shelves at the supported maximum", () => {
    expect(normalizeShelves([createDefaultShelf(1), createDefaultShelf(2)])).toHaveLength(1);
  });
});
