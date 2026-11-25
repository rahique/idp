import { z } from "zod";
import type { Box } from "@/core/domain/box";
import { createGrid, normalizeTracks, type ShelfGrid } from "@/core/domain/shelf-grid";
import { DEFAULT_GRID_COLUMNS, DEFAULT_GRID_ROWS, normalizeShelves } from "@/core/domain/shelf";

const DEFAULT_GRID: ShelfGrid = createGrid(DEFAULT_GRID_ROWS, DEFAULT_GRID_COLUMNS);

/** Repairs widths/heights (wrong totals, tiny tracks) instead of discarding the layout. */
const storedGridSchema = z
  .object({
    columnWidths: z.array(z.number()).optional(),
    rowHeights: z.array(z.number()).optional(),
    labels: z.record(z.string().regex(/^\d+-\d+$/), z.string()).optional().catch(undefined),
  })
  .transform((grid): ShelfGrid => {
    const columnWidths = normalizeTracks(grid.columnWidths, DEFAULT_GRID_COLUMNS);
    const rowHeights = normalizeTracks(grid.rowHeights, DEFAULT_GRID_ROWS);
    const labels = Object.fromEntries(
      Object.entries(grid.labels ?? {}).filter(([key]) => {
        const [row, column] = key.split("-").map(Number);
        return row < rowHeights.length && column < columnWidths.length;
      }),
    );
    return { columnWidths, rowHeights, labels };
  })
  .catch(DEFAULT_GRID);

const storedShelfSchema = z.object({
  id: z.string(),
  name: z.string(),
  contents: z.string().catch(""),
  capacity: z.number().int().positive().nullable().catch(null),
  notes: z.string().catch(""),
  monitorOccupancy: z.boolean().catch(true),
  grid: storedGridSchema.optional().transform((grid) => grid ?? DEFAULT_GRID),
});

/**
 * Parses a stored box (Realtime Database or demo localStorage). Boxes saved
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
