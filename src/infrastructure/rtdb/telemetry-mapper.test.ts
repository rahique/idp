import { describe, expect, it } from "vitest";
import { mapRawTelemetry } from "./telemetry-mapper";

describe("mapRawTelemetry", () => {
  it("maps a full ESP32 payload", () => {
    expect(
      mapRawTelemetry("FRIDGE-A1B2", {
        temperature: 4.2,
        doorOpen: true,
        shelfFilled: false,
        tempWarning: "high",
        timestamp: 1_795_600_000,
      }),
    ).toEqual({
      boxId: "FRIDGE-A1B2",
      temperatureC: 4.2,
      probesC: [],
      humidityPct: null,
      airTemperatureC: null,
      door: "open",
      shelves: [{ state: "empty", compartments: {} }],
      deviceWarning: "too-high",
      recordedAt: 1_795_600_000_000,
    });
  });

  it("keeps every temperature probe in order", () => {
    expect(
      mapRawTelemetry("b", { temperature: 6.1, temperatures: [4.2, 6.1, null], timestamp: 1 }),
    ).toMatchObject({ temperatureC: 6.1, probesC: [4.2, 6.1, null] });
  });

  it("maps humidity and air temperature", () => {
    expect(mapRawTelemetry("b", { humidity: 55.2, airTemperature: 4.6, timestamp: 1 })).toMatchObject({
      humidityPct: 55.2,
      airTemperatureC: 4.6,
    });
  });

  it("drops an impossible humidity but keeps the rest of the reading", () => {
    expect(mapRawTelemetry("b", { temperature: 4, humidity: 3276.7, timestamp: 1 })).toMatchObject({
      temperatureC: 4,
      humidityPct: null,
    });
  });

  it("marks missing sensors as unknown", () => {
    expect(mapRawTelemetry("b", { timestamp: 1 })).toMatchObject({
      temperatureC: null,
      door: "unknown",
      shelves: [],
      deviceWarning: "none",
    });
  });

  it("maps a multi-shelf array in slot order", () => {
    expect(mapRawTelemetry("b", { shelvesFilled: [true, false, null], timestamp: 1 })?.shelves.map((s) => s.state)).toEqual([
      "filled",
      "empty",
      "unknown",
    ]);
  });

  it("maps per-compartment readings onto the first shelf", () => {
    const raw = { shelfFilled: true, compartmentsFilled: { "0-0": true, "1-2": false, "0-1": null }, timestamp: 1 };
    expect(mapRawTelemetry("b", raw)?.shelves).toEqual([
      { state: "filled", compartments: { "0-0": "filled", "1-2": "empty", "0-1": "unknown" } },
    ]);
  });

  it("rejects malformed payloads", () => {
    expect(mapRawTelemetry("b", { temperature: "hot" })).toBeNull();
    expect(mapRawTelemetry("b", null)).toBeNull();
  });
});
