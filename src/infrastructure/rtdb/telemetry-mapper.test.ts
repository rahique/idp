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
      door: "open",
      shelves: ["empty"],
      deviceWarning: "too-high",
      recordedAt: 1_795_600_000_000,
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
    expect(mapRawTelemetry("b", { shelvesFilled: [true, false, null], timestamp: 1 })?.shelves).toEqual([
      "filled",
      "empty",
      "unknown",
    ]);
  });

  it("rejects malformed payloads", () => {
    expect(mapRawTelemetry("b", { temperature: "hot" })).toBeNull();
    expect(mapRawTelemetry("b", null)).toBeNull();
  });
});
