import { z } from "zod";
import type { Box } from "@/core/domain/box";
import { createGrid, isInside, normalizeTracks, setAllTracked, type ShelfGrid } from "@/core/domain/shelf-grid";
import { DEFAULT_GRID_COLUMNS, DEFAULT_GRID_ROWS, normalizeShelves } from "@/core/domain/shelf";

const DEFAULT_GRID: ShelfGrid = createGrid(DEFAULT_GRID_ROWS, DEFAULT_GRID_COLUMNS);

/** Repairs widths/heights (wrong totals, tiny tracks) instead of discarding the layout. */
const storedGridSchema = z
  .object({
    columnWidths: z.array(z.number()).optional(),
    rowHeights: z.array(z.number()).optional(),
    labels: z.record(z.string(), z.string()).optional().catch(undefined),
    ignored: z.array(z.string()).optional().catch(undefined),
  })
  .transform((grid): ShelfGrid => {
    const columnWidths = normalizeTracks(grid.columnWidths, DEFAULT_GRID_COLUMNS);
    const rowHeights = normalizeTracks(grid.rowHeights, DEFAULT_GRID_ROWS);
    const inside = (key: string) => isInside(key, rowHeights.length, columnWidths.length);
    const labels = Object.fromEntries(Object.entries(grid.labels ?? {}).filter(([key]) => inside(key)));
    const ignored = [...new Set((grid.ignored ?? []).filter(inside))].sort();
    return { columnWidths, rowHeights, labels, ignored };
  })
  .catch(DEFAULT_GRID);

const storedShelfSchema = z.object({
  id: z.string(),
  name: z.string(),
  contents: z.string().catch(""),
  capacity: z.number().int().positive().nullable().catch(null),
  notes: z.string().catch(""),
  /** Pre-0.4 shelf-wide switch; only read to migrate it into the grid. */
  monitorOccupancy: z.boolean().optional().catch(undefined),
  grid: storedGridSchema.optional().transform((grid) => grid ?? DEFAULT_GRID),
}).transform(({ monitorOccupancy, ...shelf }) =>
  // A shelf saved with its signal switched off becomes "every compartment ignored",
  // unless it already has per-compartment settings.
  monitorOccupancy === false && shelf.grid.ignored.length === 0
    ? { ...shelf, grid: setAllTracked(shelf.grid, false) }
    : shelf,
);

/**
 * Parses a stored box (Realtime Database or this browser's localStorage). Boxes saved
 * before shelves existed, or whose empty shelf list the database dropped,
 * get a default shelf.
 */
const storedBoxSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().catch(""),
  location: z.string().catch(""),
  deviceId: z.string(),
  thresholds: z.object({ minC: z.number(), maxC: z.number() }),
  shelves: z.array(storedShelfSchema).optional().catch(undefined),
  createdAt: z.number(),
});

export function parseStoredBox(raw: unknown): Box | null {
  const parsed = storedBoxSchema.safeParse(raw);
  if (!parsed.success) return null;
  return { ...parsed.data, shelves: normalizeShelves(parsed.data.shelves) };
}
