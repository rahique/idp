import { createGrid, trackedCompartmentKeys, type ShelfGrid } from "./shelf-grid";

/**
 * A shelf is a space inside a box where items (e.g. boxes of medicine) are
 * kept, laid out as a grid of compartments. The shelf's position in
 * `Box.shelves` is its slot in the device's readings. Which compartments are
 * watched for empty/filled is set per compartment in `grid.ignored`.
 */
export interface Shelf {
  id: string;
  name: string;
  /** What is kept on the shelf, e.g. "Insulin pens". */
  contents: string;
  /** How many items fit; null when not set. */
  capacity: number | null;
  notes: string;
  /** Compartment layout: rows × columns with resizable lines. */
  grid: ShelfGrid;
}

/** One shelf per box for now; raise when the hardware supports more. */
export const MAX_SHELVES_PER_BOX = 1;

export const DEFAULT_GRID_ROWS = 2;
export const DEFAULT_GRID_COLUMNS = 3;

export function createDefaultShelf(position = 1): Shelf {
  return {
    id: `shelf-${position}`,
    name: `Shelf ${position}`,
    contents: "",
    capacity: null,
    notes: "",
    grid: createGrid(DEFAULT_GRID_ROWS, DEFAULT_GRID_COLUMNS),
  };
}

/** Every box has at least one shelf and no more than the hardware supports. */
export function normalizeShelves(shelves: readonly Shelf[] | undefined): Shelf[] {
  const list = (shelves ?? []).slice(0, MAX_SHELVES_PER_BOX);
  return list.length > 0 ? list : [createDefaultShelf()];
}

/** False when every compartment's empty/filled signal is ignored. */
export function isShelfTracked(shelf: Shelf): boolean {
  return trackedCompartmentKeys(shelf.grid).length > 0;
}
