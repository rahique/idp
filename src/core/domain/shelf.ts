/**
 * A shelf is a space inside a box where items (e.g. boxes of medicine) are
 * kept. Each shelf has one occupancy sensor on the ESP32 that reports
 * empty/filled; the shelf's position in `Box.shelves` is that sensor's slot.
 */
export interface Shelf {
  id: string;
  name: string;
  /** What is kept on the shelf, e.g. "Insulin pens". */
  contents: string;
  /** How many items fit; null when not set. */
  capacity: number | null;
  notes: string;
  /**
   * false = ignore the empty/filled signal: the shelf's status is hidden and
   * it never raises an alert. Door and temperature are box-level and unaffected.
   */
  monitorOccupancy: boolean;
}

/** One shelf per box for now; raise when the hardware supports more. */
export const MAX_SHELVES_PER_BOX = 1;

export function createDefaultShelf(position = 1): Shelf {
  return {
    id: `shelf-${position}`,
    name: `Shelf ${position}`,
    contents: "",
    capacity: null,
    notes: "",
    monitorOccupancy: true,
  };
}

/** Every box has at least one shelf and no more than the hardware supports. */
export function normalizeShelves(shelves: readonly Shelf[] | undefined): Shelf[] {
  const list = (shelves ?? []).slice(0, MAX_SHELVES_PER_BOX);
  return list.length > 0 ? list : [createDefaultShelf()];
}
