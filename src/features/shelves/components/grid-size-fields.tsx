"use client";

import { NumberField } from "@/components/base/number-field/number-field";
import { MAX_TRACKS, MIN_TRACKS, resizeGrid, type ShelfGrid } from "@/core/domain/shelf-grid";

/**
 * Rows × columns for a shelf grid. Steppers keep the count within 1–10;
 * changing a count evens out that direction's sizes.
 */
export function GridSizeFields({ grid, onChange }: { grid: ShelfGrid; onChange: (grid: ShelfGrid) => void }) {
  const rows = grid.rowHeights.length;
  const columns = grid.columnWidths.length;

  return (
    <div className="grid grid-cols-2 gap-4">
      <NumberField
        label="Rows"
        value={rows}
        minValue={MIN_TRACKS}
        maxValue={MAX_TRACKS}
        step={1}
        formatOptions={{ maximumFractionDigits: 0 }}
        onChange={(value) => !Number.isNaN(value) && onChange(resizeGrid(grid, value, columns))}
      />
      <NumberField
        label="Columns"
        value={columns}
        minValue={MIN_TRACKS}
        maxValue={MAX_TRACKS}
        step={1}
        formatOptions={{ maximumFractionDigits: 0 }}
        onChange={(value) => !Number.isNaN(value) && onChange(resizeGrid(grid, rows, value))}
      />
    </div>
  );
}
