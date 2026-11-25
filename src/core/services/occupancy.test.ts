import { describe, expect, it } from "vitest";
import { createDefaultShelf } from "../domain/shelf";
import { setAllTracked, setCompartmentLabel, setCompartmentTracked } from "../domain/shelf-grid";
import type { ShelfState } from "../domain/telemetry";
import { compartmentState, describeCompartment, occupancySource, summarizeShelf } from "./occupancy";

const shelf = createDefaultShelf(); // 2 × 3
const withGrid = (grid: typeof shelf.grid) => ({ ...shelf, grid });
const KEYS = ["0-0", "0-1", "0-2", "1-0", "1-1", "1-2"];
const allFilled: Record<string, ShelfState> = Object.fromEntries(KEYS.map((key) => [key, "filled"]));
const perCompartment = (compartments: Record<string, ShelfState>) => ({ state: "unknown" as const, compartments });

describe("occupancy source", () => {
  it("uses compartment readings when the device sends them", () => {
    const reading = { state: "filled" as const, compartments: { "0-0": "empty" as const } };
    expect(occupancySource(reading)).toBe("compartment");
    expect(compartmentState(reading, "0-0")).toBe("empty");
    expect(compartmentState(reading, "1-1")).toBe("unknown");
  });

  it("shares the shelf state across compartments when there is one sensor", () => {
    expect(occupancySource({ state: "empty", compartments: {} })).toBe("shelf");
    expect(compartmentState({ state: "empty", compartments: {} }, "1-2")).toBe("empty");
  });
});

describe("summarizeShelf", () => {
  it("is filled when every tracked compartment is filled", () => {
    expect(summarizeShelf(shelf, perCompartment(allFilled))).toMatchObject({ state: "filled", emptyKeys: [], trackedCount: 6 });
  });

  it("lists empty tracked compartments", () => {
    const reading = perCompartment({ ...allFilled, "0-1": "empty", "1-2": "empty" });
    expect(summarizeShelf(shelf, reading)).toMatchObject({ state: "empty", emptyKeys: ["0-1", "1-2"] });
  });

  it("does not count ignored compartments", () => {
    const grid = setCompartmentTracked(shelf.grid, 0, 1, false);
    const reading = perCompartment({ ...allFilled, "0-1": "empty" });
    expect(summarizeShelf(withGrid(grid), reading)).toMatchObject({ state: "filled", emptyKeys: [], trackedCount: 5 });
  });

  it("is unknown when a tracked compartment has no reading", () => {
    const partial = Object.fromEntries(Object.entries(allFilled).filter(([key]) => key !== "1-1"));
    expect(summarizeShelf(shelf, perCompartment(partial)).state).toBe("unknown");
  });

  it("is ignored when no compartment is tracked", () => {
    expect(summarizeShelf(withGrid(setAllTracked(shelf.grid, false)), { state: "empty", compartments: {} })).toMatchObject({
      ignored: true,
      state: "unknown",
    });
  });
});

describe("describeCompartment", () => {
  it("uses position and name", () => {
    expect(describeCompartment(withGrid(setCompartmentLabel(shelf.grid, 1, 2, "Milk")), "1-2")).toBe("B3 (Milk)");
    expect(describeCompartment(shelf, "0-0")).toBe("A1");
  });
});
