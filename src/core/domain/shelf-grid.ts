/**
 * A shelf's layout: a grid of compartments. Column widths and row heights are
 * fractions of the shelf (each list sums to 1), so the layout is independent
 * of screen size. Compartments are addressed by row and column (0-based).
 */
export interface ShelfGrid {
  columnWidths: number[];
  rowHeights: number[];
  /** Optional names, keyed by compartmentKey(row, column). */
  labels: Record<string, string>;
}

export const MIN_TRACKS = 1;
export const MAX_TRACKS = 10;
/** No row or column may be thinner than this fraction of the shelf. */
export const MIN_TRACK_FRACTION = 0.05;

const clampCount = (count: number) => Math.min(MAX_TRACKS, Math.max(MIN_TRACKS, Math.round(count)));

const round = (value: number) => Math.round(value * 10_000) / 10_000;

export function equalTracks(count: number): number[] {
  const n = clampCount(count);
  return Array.from({ length: n }, () => 1 / n);
}

export function createGrid(rows: number, columns: number): ShelfGrid {
  return { columnWidths: equalTracks(columns), rowHeights: equalTracks(rows), labels: {} };
}

export const compartmentKey = (row: number, column: number) => `${row}-${column}`;

/** Spreadsheet-style name: row letter + column number, e.g. "B3". */
export function compartmentName(row: number, column: number): string {
  return `${String.fromCharCode(65 + row)}${column + 1}`;
}

/**
 * Changes the number of rows/columns. Sizes reset to equal when a count
 * changes (keeps the result predictable); labels outside the new grid are
 * dropped.
 */
export function resizeGrid(grid: ShelfGrid, rows: number, columns: number): ShelfGrid {
  const rowHeights = clampCount(rows) === grid.rowHeights.length ? grid.rowHeights : equalTracks(rows);
  const columnWidths = clampCount(columns) === grid.columnWidths.length ? grid.columnWidths : equalTracks(columns);
  const labels = Object.fromEntries(
    Object.entries(grid.labels).filter(([key]) => {
      const [row, column] = key.split("-").map(Number);
      return row < rowHeights.length && column < columnWidths.length;
    }),
  );
  return { columnWidths, rowHeights, labels };
}

/**
 * Moves the line between track `index` and `index + 1` by `delta` (a fraction
 * of the shelf). Only those two tracks change, so the total stays 1; the move
 * stops where either would drop below MIN_TRACK_FRACTION.
 */
export function moveDivider(sizes: readonly number[], index: number, delta: number): number[] {
  if (index < 0 || index >= sizes.length - 1) return [...sizes];
  const before = sizes[index];
  const after = sizes[index + 1];
  const clamped = Math.min(after - MIN_TRACK_FRACTION, Math.max(MIN_TRACK_FRACTION - before, delta));
  const next = [...sizes];
  next[index] = round(before + clamped);
  next[index + 1] = round(after - clamped);
  return next;
}

/** Where each divider sits, as a fraction from the start (one fewer than tracks). */
export function dividerPositions(sizes: readonly number[]): number[] {
  const positions: number[] = [];
  let offset = 0;
  for (let i = 0; i < sizes.length - 1; i++) {
    offset += sizes[i];
    positions.push(offset);
  }
  return positions;
}

/**
 * Repairs a stored/received track list: right length range, no tiny or
 * negative tracks, sums to 1. Returns equal tracks when unusable.
 */
export function normalizeTracks(sizes: readonly number[] | undefined, fallbackCount: number): number[] {
  if (!sizes || sizes.length < MIN_TRACKS || sizes.length > MAX_TRACKS || sizes.some((s) => !(s > 0))) {
    return equalTracks(fallbackCount);
  }
  const floored = sizes.map((s) => Math.max(s, MIN_TRACK_FRACTION));
  const total = floored.reduce((sum, s) => sum + s, 0);
  return floored.map((s) => round(s / total));
}

export function setCompartmentLabel(grid: ShelfGrid, row: number, column: number, label: string): ShelfGrid {
  const key = compartmentKey(row, column);
  const labels = { ...grid.labels };
  if (label.trim()) labels[key] = label.trim();
  else delete labels[key];
  return { ...grid, labels };
}
