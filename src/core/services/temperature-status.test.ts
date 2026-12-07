import { describe, expect, it } from "vitest";
import { DEFAULT_THRESHOLDS } from "../domain/box";
import { evaluateBoxTemperature } from "./temperature-status";

const range = DEFAULT_THRESHOLDS; // 2–8 °C

describe("evaluateBoxTemperature", () => {
  it("uses the single sensor when there are no probes", () => {
    expect(evaluateBoxTemperature({ temperatureC: 5, probesC: [] }, range)).toEqual({ status: "normal", temperatureC: 5 });
    expect(evaluateBoxTemperature({ temperatureC: null, probesC: [] }, range)).toEqual({ status: "unknown", temperatureC: null });
    expect(evaluateBoxTemperature(null, range).status).toBe("unknown");
  });

  it("is normal when every probe is in range, showing the warmest", () => {
    expect(evaluateBoxTemperature({ temperatureC: 6, probesC: [4, 6, null, 3, 5] }, range)).toEqual({
      status: "normal",
      temperatureC: 6,
    });
  });

  it("is too warm if any probe is above the range", () => {
    expect(evaluateBoxTemperature({ temperatureC: 9, probesC: [4, 9, 5] }, range)).toEqual({ status: "too-high", temperatureC: 9 });
  });

  it("is too cold if any probe is below the range, showing the coldest", () => {
    expect(evaluateBoxTemperature({ temperatureC: 6, probesC: [6, 1.5, 4] }, range)).toEqual({ status: "too-low", temperatureC: 1.5 });
  });

  it("prefers too warm when probes are out on both sides", () => {
    expect(evaluateBoxTemperature({ temperatureC: 9, probesC: [9, 1] }, range).status).toBe("too-high");
  });

  it("is unknown when no probe answered", () => {
    expect(evaluateBoxTemperature({ temperatureC: null, probesC: [null, null] }, range).status).toBe("unknown");
  });
});
