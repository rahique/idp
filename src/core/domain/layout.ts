/**
 * How a user's dashboard arranges its boxes. Stored per user and restored
 * across sessions.
 */

export type LayoutMode = "grid" | "list";
export type GridColumns = 2 | 3 | 4;
export type CardDensity = "comfortable" | "compact";
/** How many grid columns a card spans. */
export type CardSize = 1 | 2;

export interface CardFields {
  temperature: boolean;
  temperatureStatus: boolean;
  door: boolean;
  shelf: boolean;
  lastUpdated: boolean;
}

export interface DashboardLayout {
  mode: LayoutMode;
  columns: GridColumns;
  density: CardDensity;
  /** Box IDs in display order. Boxes missing here are appended in creation order. */
  order: string[];
  cardSizes: Record<string, CardSize>;
  fields: CardFields;
  updatedAt: number;
}

export const DEFAULT_LAYOUT: DashboardLayout = {
  mode: "grid",
  columns: 3,
  density: "comfortable",
  order: [],
  cardSizes: {},
  fields: { temperature: true, temperatureStatus: true, door: true, shelf: true, lastUpdated: true },
  updatedAt: 0,
};

/**
 * Sorts items by a saved order. Items not in the order (e.g. newly paired
 * boxes) keep their relative position at the end; IDs in the order that no
 * longer exist (e.g. removed boxes) are ignored.
 */
export function applyOrder<T extends { id: string }>(items: readonly T[], order: readonly string[]): T[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  const known = items.filter((item) => rank.has(item.id)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
  const unknown = items.filter((item) => !rank.has(item.id));
  return [...known, ...unknown];
}

/** Moves one ID to another's position. Returns a new array. */
export function moveItem(order: readonly string[], fromId: string, toId: string): string[] {
  const from = order.indexOf(fromId);
  const to = order.indexOf(toId);
  if (from === -1 || to === -1 || from === to) return [...order];
  const next = [...order];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
