import { describe, expect, it } from "vitest";
import { createDefaultShelf } from "@/core/domain/shelf";
import { createGrid } from "@/core/domain/shelf-grid";
import { parseStoredBox } from "./box-schema";

const stored = {
  id: "FRIDGE-A1B2",
  name: "Medicine Fridge",
  description: "",
  location: "Lab",
  deviceId: "FRIDGE-A1B2",
  thresholds: { minC: 2, maxC: 8 },
  createdAt: 1,
};

describe("parseStoredBox", () => {
  it("gives a box saved before shelves existed a default shelf", () => {
    expect(parseStoredBox(stored)?.shelves).toEqual([createDefaultShelf()]);
  });

  it("keeps a saved shelf", () => {
    const shelf = {
      id: "shelf-1",
      name: "Top",
      contents: "Insulin",
      capacity: 12,
      notes: "n",
      grid: { columnWidths: [0.7, 0.3], rowHeights: [1], labels: { "0-1": "Spare" }, ignored: ["0-1"] },
    };
    expect(parseStoredBox({ ...stored, shelves: [shelf] })?.shelves).toEqual([shelf]);
  });

  it("repairs bad shelf fields instead of dropping the box", () => {
    const shelf = { id: "shelf-1", name: "Top", capacity: -3, monitorOccupancy: "no" };
    expect(parseStoredBox({ ...stored, shelves: [shelf] })?.shelves[0]).toMatchObject({
      capacity: null,
      grid: { ignored: [] },
      contents: "",
    });
  });

  it("gives a shelf saved before grids existed the default grid", () => {
    const shelf = { id: "shelf-1", name: "Top" };
    expect(parseStoredBox({ ...stored, shelves: [shelf] })?.shelves[0].grid).toEqual(createGrid(2, 3));
  });

  it("repairs a damaged grid and drops labels outside it", () => {
    const grid = { columnWidths: [2, 2], rowHeights: [0, 1], labels: { "0-1": "ok", "5-5": "gone", bad: "x" } };
    const repaired = parseStoredBox({ ...stored, shelves: [{ id: "shelf-1", name: "Top", grid }] })?.shelves[0].grid;
    expect(repaired?.columnWidths).toEqual([0.5, 0.5]);
    expect(repaired?.rowHeights).toEqual([0.5, 0.5]);
  });

  it("migrates a shelf saved with its signal switched off to all compartments ignored", () => {
    const shelf = { id: "shelf-1", name: "Top", monitorOccupancy: false, grid: { columnWidths: [0.5, 0.5], rowHeights: [1] } };
    const parsed = parseStoredBox({ ...stored, shelves: [shelf] })?.shelves[0];
    expect(parsed?.grid.ignored).toEqual(["0-0", "0-1"]);
    expect(parsed).not.toHaveProperty("monitorOccupancy");
  });

  it("drops duplicate and out-of-grid ignored keys", () => {
    const grid = { columnWidths: [0.5, 0.5], rowHeights: [1], ignored: ["0-1", "0-1", "4-4", "x"] };
    expect(parseStoredBox({ ...stored, shelves: [{ id: "shelf-1", name: "Top", grid }] })?.shelves[0].grid.ignored).toEqual(["0-1"]);
  });

  it("rejects a box missing required fields", () => {
    expect(parseStoredBox({ id: "x" })).toBeNull();
  });
});
