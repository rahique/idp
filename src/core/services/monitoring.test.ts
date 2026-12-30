import { describe, expect, it } from "vitest";
import { createDefaultAlertEngine } from "../alerts/alert-engine";
import type { Box } from "../domain/box";
import { createDefaultShelf } from "../domain/shelf";
import { setCompartmentLabel, setCompartmentTracked } from "../domain/shelf-grid";
import type { ShelfReading, TelemetrySnapshot } from "../domain/telemetry";
import { deriveEvents } from "./events";
import { summarizeFleet } from "./fleet-summary";

const makeBox = (id: string, name = id): Box => ({
  id,
  name,
  description: "",
  location: "",
  deviceId: id,
  thresholds: { minC: 2, maxC: 8 },
  shelves: [createDefaultShelf()],
  createdAt: 0,
});

const filled: ShelfReading = { state: "filled", compartments: {} };
const reading = (at: number, overrides: Partial<TelemetrySnapshot> = {}): TelemetrySnapshot => ({
  boxId: "a",
  temperatureC: 5,
  probesC: [],
  humidityPct: null,
  airTemperatureC: null,
  door: "closed",
  shelves: [filled],
  deviceWarning: "none",
  recordedAt: at,
  ...overrides,
});

describe("summarizeFleet", () => {
  const engine = createDefaultAlertEngine();
  const now = 1_000_000;

  it("counts online/offline, averages online temperatures and collects alerts", () => {
    const boxes = [makeBox("a"), makeBox("b"), makeBox("c"), makeBox("d")];
    const latest = new Map<string, TelemetrySnapshot | null>([
      ["a", reading(now, { temperatureC: 4 })],
      ["b", reading(now, { temperatureC: 10, door: "open" })],
      ["c", reading(now - 60 * 60_000, { temperatureC: 30 })], // offline: excluded from the average
      ["d", null], // never reported
    ]);
    const summary = summarizeFleet(boxes, latest, engine, now);
    expect(summary).toMatchObject({ total: 4, online: 2, offline: 2, averageTemperatureC: 7, openDoors: 1 });
    // Critical first: b too warm, c too warm + offline; then the open door warning.
    expect(summary.alerts.map((a) => `${a.boxId}:${a.type}`)).toEqual([
      "b:temperature-high",
      "c:temperature-high",
      "c:device-offline",
      "b:door-open",
    ]);
  });

  it("has no average when nothing reports", () => {
    expect(summarizeFleet([makeBox("a")], new Map(), engine, now).averageTemperatureC).toBeNull();
  });
});

describe("deriveEvents", () => {
  const box = makeBox("a", "Fridge");
  const minute = 60_000;

  it("finds door, temperature and gap events, newest first", () => {
    const history = [
      reading(0),
      reading(1 * minute, { door: "open" }),
      reading(2 * minute, { door: "closed", temperatureC: 9 }),
      reading(3 * minute, { temperatureC: 6 }),
      reading(20 * minute, { temperatureC: 1 }),
    ];
    expect(deriveEvents(box, history).map((e) => e.type)).toEqual([
      "temperature-low",
      "data-gap",
      "temperature-normal",
      "temperature-high",
      "door-closed",
      "door-opened",
    ]);
  });

  it("reports compartment changes only for tracked compartments", () => {
    let grid = setCompartmentLabel(box.shelves[0].grid, 0, 1, "Milk");
    grid = setCompartmentTracked(grid, 0, 0, false);
    const withGrid = { ...box, shelves: [{ ...box.shelves[0], grid }] };
    const per = (c: Record<string, "filled" | "empty">): ShelfReading => ({ state: "unknown", compartments: c });
    const history = [
      reading(0, { shelves: [per({ "0-0": "filled", "0-1": "filled" })] }),
      reading(minute, { shelves: [per({ "0-0": "empty", "0-1": "empty" })] }),
      reading(2 * minute, { shelves: [per({ "0-0": "empty", "0-1": "filled" })] }),
    ];
    expect(deriveEvents(withGrid, history).map((e) => e.message)).toEqual([
      "Fridge: Shelf 1 A2 (Milk) refilled",
      "Fridge: Shelf 1 A2 (Milk) emptied",
    ]);
  });

  it("raises one event per change when the device has a single shelf sensor", () => {
    const history = [reading(0), reading(minute, { shelves: [{ state: "empty", compartments: {} }] })];
    expect(deriveEvents(box, history).map((e) => e.message)).toEqual(["Fridge: Shelf 1 emptied"]);
  });

  it("does not report gaps for a device that simply reports every few minutes", () => {
    const history = Array.from({ length: 10 }, (_, i) => reading(i * 5 * minute));
    expect(deriveEvents(box, history)).toEqual([]);
  });

  it("still reports a real outage in sparse data", () => {
    const history = [...Array.from({ length: 6 }, (_, i) => reading(i * 5 * minute)), reading(90 * minute)];
    expect(deriveEvents(box, history).map((e) => e.message)).toEqual(["Fridge: no data for 65 min"]);
  });

  it("needs at least two readings", () => {
    expect(deriveEvents(box, [reading(0, { door: "open" })])).toEqual([]);
  });
});
