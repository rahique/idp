import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUT } from "@/core/domain/layout";
import { parseStoredLayout } from "./layout-schema";

describe("parseStoredLayout", () => {
  it("returns null when nothing is stored", () => {
    expect(parseStoredLayout(null)).toBeNull();
    expect(parseStoredLayout("nope")).toBeNull();
  });

  it("fills fields the database dropped", () => {
    expect(parseStoredLayout({ mode: "list", updatedAt: 5 })).toEqual({ ...DEFAULT_LAYOUT, mode: "list", updatedAt: 5 });
  });

  it("replaces invalid values with defaults instead of failing", () => {
    const parsed = parseStoredLayout({ columns: 7, cardSizes: { a: 3 }, fields: { door: "yes" } });
    expect(parsed?.columns).toBe(DEFAULT_LAYOUT.columns);
    expect(parsed?.cardSizes).toEqual({});
    expect(parsed?.fields.door).toBe(true);
  });

  it("keeps a valid layout as-is", () => {
    const layout = { ...DEFAULT_LAYOUT, columns: 4 as const, order: ["b", "a"], cardSizes: { a: 2 as const } };
    expect(parseStoredLayout(layout)).toEqual(layout);
  });
});
