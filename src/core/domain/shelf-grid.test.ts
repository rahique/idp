import { describe, expect, it } from "vitest";
import {
  compartmentName,
  createGrid,
  dividerPositions,
  MIN_TRACK_FRACTION,
  moveDivider,
  normalizeTracks,
  resizeGrid,
  setAllTracked,
  setCompartmentLabel,
  setCompartmentTracked,
  trackedCompartmentKeys,
} from "./shelf-grid";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("createGrid", () => {
  it("makes equal rows and columns", () => {
    const grid = createGrid(2, 4);
    expect(grid.rowHeights).toEqual([0.5, 0.5]);
    expect(grid.columnWidths).toEqual([0.25, 0.25, 0.25, 0.25]);
  });

  it("keeps counts within 1–10", () => {
    expect(createGrid(0, 50).rowHeights).toHaveLength(1);
    expect(createGrid(0, 50).columnWidths).toHaveLength(10);
  });
});

describe("moveDivider", () => {
  it("moves only the two neighbouring tracks and keeps the total", () => {
    const next = moveDivider([0.25, 0.25, 0.5], 0, 0.1);
    expect(next).toEqual([0.35, 0.15, 0.5]);
    expect(sum(next)).toBeCloseTo(1);
  });

  it("stops before a track gets thinner than the minimum", () => {
    expect(moveDivider([0.5, 0.5], 0, 0.9)).toEqual([1 - MIN_TRACK_FRACTION, MIN_TRACK_FRACTION]);
    expect(moveDivider([0.5, 0.5], 0, -0.9)).toEqual([MIN_TRACK_FRACTION, 1 - MIN_TRACK_FRACTION]);
  });

  it("ignores a divider that doesn't exist", () => {
    expect(moveDivider([0.5, 0.5], 1, 0.1)).toEqual([0.5, 0.5]);
  });
});

describe("resizeGrid", () => {
  it("keeps sizes when the count is unchanged", () => {
    const grid = { ...createGrid(2, 2), columnWidths: [0.7, 0.3] };
    expect(resizeGrid(grid, 3, 2).columnWidths).toEqual([0.7, 0.3]);
  });

  it("resets sizes for a changed count and drops labels outside the grid", () => {
    let grid = setCompartmentLabel(createGrid(2, 3), 0, 2, "Insulin");
    grid = setCompartmentLabel(grid, 1, 0, "Vaccines");
    const smaller = resizeGrid(grid, 2, 2);
    expect(smaller.columnWidths).toEqual([0.5, 0.5]);
    expect(smaller.labels).toEqual({ "1-0": "Vaccines" });
  });
});

describe("dividerPositions", () => {
  it("gives the cumulative line positions", () => {
    expect(dividerPositions([0.2, 0.3, 0.5])).toEqual([0.2, 0.5]);
  });
});

describe("normalizeTracks", () => {
  it("rescales to a total of 1", () => {
    expect(normalizeTracks([1, 1, 2], 1)).toEqual([0.25, 0.25, 0.5]);
  });

  it("falls back to equal tracks for unusable input", () => {
    expect(normalizeTracks(undefined, 2)).toEqual([0.5, 0.5]);
    expect(normalizeTracks([0.5, -1], 3)).toHaveLength(3);
    expect(normalizeTracks(new Array(11).fill(0.1), 2)).toEqual([0.5, 0.5]);
  });
});

describe("compartment labels", () => {
  it("names compartments like a spreadsheet", () => {
    expect(compartmentName(0, 0)).toBe("A1");
    expect(compartmentName(2, 4)).toBe("C5");
  });

  it("sets and clears a label", () => {
    const grid = setCompartmentLabel(createGrid(1, 1), 0, 0, "  Insulin ");
    expect(grid.labels).toEqual({ "0-0": "Insulin" });
    expect(setCompartmentLabel(grid, 0, 0, " ").labels).toEqual({});
  });
});

describe("compartment tracking", () => {
  it("tracks every compartment by default", () => {
    expect(trackedCompartmentKeys(createGrid(1, 3))).toEqual(["0-0", "0-1", "0-2"]);
  });

  it("ignores and re-tracks a single compartment", () => {
    const ignored = setCompartmentTracked(createGrid(1, 3), 0, 1, false);
    expect(ignored.ignored).toEqual(["0-1"]);
    expect(trackedCompartmentKeys(ignored)).toEqual(["0-0", "0-2"]);
    expect(setCompartmentTracked(ignored, 0, 1, true).ignored).toEqual([]);
  });

  it("does not duplicate an ignored key", () => {
    const twice = setCompartmentTracked(setCompartmentTracked(createGrid(1, 2), 0, 0, false), 0, 0, false);
    expect(twice.ignored).toEqual(["0-0"]);
  });

  it("tracks or ignores everything at once", () => {
    expect(setAllTracked(createGrid(2, 2), false).ignored).toEqual(["0-0", "0-1", "1-0", "1-1"]);
    expect(setAllTracked(setAllTracked(createGrid(2, 2), false), true).ignored).toEqual([]);
  });

  it("drops ignored compartments that fall outside a smaller grid", () => {
    const grid = setCompartmentTracked(setCompartmentTracked(createGrid(2, 3), 0, 2, false), 1, 0, false);
    expect(resizeGrid(grid, 2, 2).ignored).toEqual(["1-0"]);
  });
});
