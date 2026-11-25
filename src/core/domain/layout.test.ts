import { describe, expect, it } from "vitest";
import { applyOrder, moveItem } from "./layout";

const items = ["a", "b", "c", "d"].map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("applyOrder", () => {
  it("follows the saved order", () => {
    expect(ids(applyOrder(items, ["c", "a", "d", "b"]))).toEqual(["c", "a", "d", "b"]);
  });

  it("appends items the order doesn't know, keeping their relative order", () => {
    expect(ids(applyOrder(items, ["d", "b"]))).toEqual(["d", "b", "a", "c"]);
  });

  it("ignores IDs that no longer exist", () => {
    expect(ids(applyOrder(items, ["x", "b", "y"]))).toEqual(["b", "a", "c", "d"]);
  });
});

describe("moveItem", () => {
  it("moves forward and backward", () => {
    expect(moveItem(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
  });

  it("returns a copy when nothing moves", () => {
    const order = ["a", "b"];
    const result = moveItem(order, "a", "zzz");
    expect(result).toEqual(order);
    expect(result).not.toBe(order);
  });
});
