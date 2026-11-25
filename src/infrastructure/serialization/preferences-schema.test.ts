import { describe, expect, it } from "vitest";
import { DEFAULT_PREFERENCES } from "@/core/domain/preferences";
import { parseStoredPreferences } from "./preferences-schema";

describe("parseStoredPreferences", () => {
  it("returns null when nothing is stored", () => {
    expect(parseStoredPreferences(null)).toBeNull();
  });

  it("fills missing fields with defaults", () => {
    expect(parseStoredPreferences({ temperatureUnit: "F" })).toEqual({ ...DEFAULT_PREFERENCES, temperatureUnit: "F" });
  });

  it("repairs invalid values", () => {
    expect(parseStoredPreferences({ temperatureUnit: "K", alertCategories: { door: "no", shelf: false } })).toEqual({
      temperatureUnit: "C",
      alertCategories: { temperature: true, door: true, shelf: false, connectivity: true },
    });
  });
});
