import { describe, expect, it } from "vitest";
import { fieldErrors, pairBoxRequestSchema, shelfSchema } from "./box-schemas";

const shelf = { id: "shelf-1", name: "Top", contents: "Insulin", capacity: 12, notes: "", monitorOccupancy: true };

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
