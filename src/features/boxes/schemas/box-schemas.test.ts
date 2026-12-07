import { describe, expect, it } from "vitest";
import { createGrid } from "@/core/domain/shelf-grid";
import { fieldErrors, pairBoxRequestSchema, shelfSchema } from "./box-schemas";

const shelf = { id: "shelf-1", name: "Top", contents: "Insulin", capacity: 12, notes: "", grid: createGrid(2, 3) };

describe("shelfSchema", () => {
  it("accepts a valid shelf and trims text", () => {
    expect(shelfSchema.parse({ ...shelf, name: "  Top  " }).name).toBe("Top");
  });

  it("allows no capacity", () => {
    expect(shelfSchema.safeParse({ ...shelf, capacity: null }).success).toBe(true);
  });

  it.each([
    [{ name: " " }, "name"],
    [{ capacity: 0 }, "capacity"],
    [{ capacity: 2.5 }, "capacity"],
    [{ id: "../hack" }, "id"],
  ])("rejects %o", (patch, field) => {
    const result = shelfSchema.safeParse({ ...shelf, ...patch });
    expect(result.success).toBe(false);
    if (!result.success) expect(Object.keys(fieldErrors(result.error))).toContain(field);
  });
});

describe("shelf grid validation", () => {
  it.each([
    ["sizes that don't add up", { columnWidths: [0.5, 0.2], rowHeights: [1], labels: {}, ignored: [] }],
    ["a track thinner than the minimum", { columnWidths: [0.99, 0.01], rowHeights: [1], labels: {}, ignored: [] }],
    ["more than 10 columns", { columnWidths: new Array(11).fill(1 / 11), rowHeights: [1], labels: {}, ignored: [] }],
    ["a malformed label key", { columnWidths: [1], rowHeights: [1], labels: { "a/b": "x" }, ignored: [] }],
    ["an ignored compartment outside the grid", { columnWidths: [1], rowHeights: [1], labels: {}, ignored: ["3-3"] }],
  ])("rejects %s", (_label, grid) => {
    expect(shelfSchema.safeParse({ ...shelf, grid }).success).toBe(false);
  });
});

describe("pairBoxRequestSchema", () => {
  it("accepts a code alone", () => {
    expect(pairBoxRequestSchema.parse({ code: "FRIDGE-A1B2-7K9P2Q" })).toEqual({ code: "FRIDGE-A1B2-7K9P2Q", name: "" });
  });

  it("rejects a malformed code before calling the server", () => {
    expect(pairBoxRequestSchema.safeParse({ code: "HELLO" }).success).toBe(false);
  });

  it("rejects more shelves than a box supports", () => {
    expect(pairBoxRequestSchema.safeParse({ code: "FRIDGE-A1B2-7K9P2Q", shelves: [shelf, { ...shelf, id: "shelf-2" }] }).success).toBe(false);
  });
});

describe("pairing code messages", () => {
  const message = (code: string) => {
    const result = pairBoxRequestSchema.safeParse({ code, name: "" });
    return result.success ? null : result.error.issues[0]?.message;
  };

  it("explains that only the box ID was entered", () => {
    expect(message("FRIDGE-A1B2")).toMatch(/only the box ID/);
  });

  it("shows the expected shape for anything else", () => {
    expect(message("hello")).toMatch(/FRIDGE-A1B2-7K9P2Q/);
  });

  it("accepts a full code", () => {
    expect(message("fridge-a1b2-7k9p2q")).toBeNull();
  });
});
