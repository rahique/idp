import { describe, expect, it } from "vitest";
import { createDefaultAlertEngine } from "../alerts/alert-engine";
import type { Alert } from "../domain/alert";
import type { Box } from "../domain/box";
import { DEFAULT_PREFERENCES } from "../domain/preferences";
import { createDefaultShelf } from "../domain/shelf";
import type { TelemetrySnapshot } from "../domain/telemetry";
import { deriveEvents, type BoxEvent } from "./events";
import { formatTemperature, fromDisplayTemperature, toDisplayTemperature } from "./units";
import { visibleAlerts, visibleEvents } from "./visibility";

const box: Box = {
  id: "a",
  name: "Fridge",
  description: "",
  location: "",
  deviceId: "a",
  thresholds: { minC: 2, maxC: 8 },
  shelves: [createDefaultShelf()],
  createdAt: 0,
};
const reading = (at: number, temperatureC: number): TelemetrySnapshot => ({
  boxId: "a",
  temperatureC,
  probesC: [],
  humidityPct: null,
  airTemperatureC: null,
  door: "closed",
  shelves: [{ state: "filled", compartments: {} }],
  deviceWarning: "none",
  recordedAt: at,
});

describe("temperature units", () => {
  it("converts both ways", () => {
    expect(toDisplayTemperature(100, "F")).toBe(212);
    expect(fromDisplayTemperature(212, "F")).toBe(100);
    expect(fromDisplayTemperature(46.4, "F")).toBe(8);
    expect(fromDisplayTemperature(5, "C")).toBe(5);
    expect(formatTemperature(8, "F")).toBe("46.4°F");
  });

  it("uses the user's unit in alert and event messages", () => {
    const [alert] = createDefaultAlertEngine().evaluate({ box, snapshot: reading(0, 10), now: 0, unit: "F" });
    expect(alert.message).toBe("Fridge is too warm (50.0°F, max 46.4°F)");
    const [event] = deriveEvents(box, [reading(0, 5), reading(60_000, 10)], { unit: "F" });
    expect(event.message).toBe("Fridge: too warm (50.0°F)");
  });
});

describe("visibility by category", () => {
  const alerts = [
    { type: "door-open" },
    { type: "temperature-high" },
    { type: "shelf-empty" },
    { type: "device-offline" },
  ] as Alert[];
  const events = [{ type: "door-closed" }, { type: "data-gap" }, { type: "compartment-refilled" }] as BoxEvent[];

  it("shows everything by default", () => {
    expect(visibleAlerts(alerts, DEFAULT_PREFERENCES)).toHaveLength(4);
    expect(visibleEvents(events, DEFAULT_PREFERENCES)).toHaveLength(3);
  });

  it("hides chosen categories", () => {
    const preferences = {
      ...DEFAULT_PREFERENCES,
      alertCategories: { ...DEFAULT_PREFERENCES.alertCategories, door: false, connectivity: false },
    };
    expect(visibleAlerts(alerts, preferences).map((a) => a.type)).toEqual(["temperature-high", "shelf-empty"]);
    expect(visibleEvents(events, preferences).map((e) => e.type)).toEqual(["compartment-refilled"]);
  });
});
