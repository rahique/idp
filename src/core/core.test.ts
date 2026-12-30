import { describe, expect, it } from "vitest";
import { createDefaultAlertEngine } from "./alerts/alert-engine";
import type { Box } from "./domain/box";
import { parsePairingCode } from "./domain/pairing";
import { createDefaultShelf, normalizeShelves } from "./domain/shelf";
import type { ShelfReading, ShelfState, TelemetrySnapshot } from "./domain/telemetry";
import { setAllTracked, setCompartmentLabel, setCompartmentTracked } from "./domain/shelf-grid";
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

/** A reading from firmware with one sensor for the whole shelf. */
const shelfOnly = (state: ShelfState): ShelfReading => ({ state, compartments: {} });
/** A reading from firmware with a sensor per compartment. */
const perCompartment = (compartments: Record<string, ShelfState>): ShelfReading => ({ state: "unknown", compartments });

const snapshot = (overrides: Partial<TelemetrySnapshot> = {}): TelemetrySnapshot => ({
  boxId: box.id,
  temperatureC: 5,
  probesC: [],
  humidityPct: null,
  airTemperatureC: null,
  door: "closed",
  shelves: [shelfOnly("filled")],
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
      .evaluate({ box, snapshot: snapshot({ temperatureC: 12, door: "open", shelves: [shelfOnly("empty")] }), now })
      .map((a) => a.type);
    expect(types).toEqual(["temperature-high", "door-open", "shelf-empty"]);
  });

  it("raises one shelf alert when the device has a single shelf sensor", () => {
    const alerts = engine.evaluate({ box, snapshot: snapshot({ shelves: [shelfOnly("empty")] }), now });
    expect(alerts).toHaveLength(1);
    const [alert] = alerts;
    expect(alert).toMatchObject({ type: "shelf-empty", shelfId: "shelf-1", message: "Medicine Fridge: Shelf 1 is empty (Insulin)" });
  });

  it("ignores a shelf whose compartments are all ignored, but still alerts on door and temperature", () => {
    const ignored = { ...box, shelves: [{ ...box.shelves[0], grid: setAllTracked(box.shelves[0].grid, false) }] };
    const types = engine
      .evaluate({ box: ignored, snapshot: snapshot({ temperatureC: 12, door: "open", shelves: [shelfOnly("empty")] }), now })
      .map((a) => a.type);
    expect(types).toEqual(["temperature-high", "door-open"]);
  });

  it("alerts per empty compartment, skipping ignored ones", () => {
    let grid = setCompartmentLabel(box.shelves[0].grid, 1, 2, "Milk");
    grid = setCompartmentTracked(grid, 0, 0, false);
    const withGrid = { ...box, shelves: [{ ...box.shelves[0], grid }] };
    const reading = perCompartment({ "0-0": "empty", "0-1": "filled", "1-2": "empty" });
    const alerts = engine.evaluate({ box: withGrid, snapshot: snapshot({ shelves: [reading] }), now });
    expect(alerts.map((a) => [a.compartmentKey, a.message])).toEqual([["1-2", "Medicine Fridge: Shelf 1 B3 (Milk) is empty"]]);
  });

  it("raises nothing when only ignored compartments are empty", () => {
    const grid = setCompartmentTracked(box.shelves[0].grid, 0, 0, false);
    const withGrid = { ...box, shelves: [{ ...box.shelves[0], grid }] };
    const reading = perCompartment({ "0-0": "empty", "0-1": "filled" });
    expect(engine.evaluate({ box: withGrid, snapshot: snapshot({ shelves: [reading] }), now })).toEqual([]);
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
