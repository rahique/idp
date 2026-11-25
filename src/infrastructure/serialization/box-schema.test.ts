import { describe, expect, it } from "vitest";
import { createDefaultShelf } from "@/core/domain/shelf";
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
    const shelf = { id: "shelf-1", name: "Top", contents: "Insulin", capacity: 12, notes: "n", monitorOccupancy: false };
    expect(parseStoredBox({ ...stored, shelves: [shelf] })?.shelves).toEqual([shelf]);
  });

  it("repairs bad shelf fields instead of dropping the box", () => {
    const shelf = { id: "shelf-1", name: "Top", capacity: -3, monitorOccupancy: "no" };
    expect(parseStoredBox({ ...stored, shelves: [shelf] })?.shelves[0]).toMatchObject({
      capacity: null,
      monitorOccupancy: true,
      contents: "",
    });
  });

  it("rejects a box missing required fields", () => {
    expect(parseStoredBox({ id: "x" })).toBeNull();
  });
});
