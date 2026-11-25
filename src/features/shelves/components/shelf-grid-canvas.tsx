"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Chip } from "@/components/base/badges/chip";
import { statusColor } from "@/components/boards/status-chip";
import {
  compartmentKey,
  compartmentName,
  dividerPositions,
  isCompartmentTracked,
  moveDivider,
  type ShelfGrid,
} from "@/core/domain/shelf-grid";
import type { ShelfState } from "@/core/domain/telemetry";
import { cx } from "@/utils/cx";

type Axis = "column" | "row";

export interface CompartmentRef {
  row: number;
  column: number;
}

/** Arrow keys move a focused line by this fraction (Shift: 10×). */
const KEY_STEP = 0.01;

const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

const STATE_TEXT: Record<ShelfState, string> = { filled: "Filled", empty: "Empty", unknown: "No data" };

/**
 * The shelf drawn as a grid of compartments. Drag the lines between rows or
 * columns to resize them (mouse, touch or pen); focus a line and use the
 * arrow keys for the same with the keyboard. Click a compartment to select it.
 * With no `onChange` the grid is a read-only picture. With `stateOf`, each
 * tracked compartment shows its live empty/filled state; ignored compartments
 * are greyed out and marked "Ignored".
 */
export function ShelfGridCanvas({
  grid,
  onChange,
  selected,
  onSelect,
  stateOf,
  className,
}: {
  grid: ShelfGrid;
  /** Live state of a compartment by key; omit to hide occupancy. */
  stateOf?: (key: string) => ShelfState;
  onChange?: (grid: ShelfGrid) => void;
  selected?: CompartmentRef | null;
  onSelect?: (compartment: CompartmentRef) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ axis: Axis; index: number; start: number; sizes: number[] } | null>(null);
  const [active, setActive] = useState<{ axis: Axis; index: number } | null>(null);
  const editable = Boolean(onChange);

  const sizesFor = (axis: Axis) => (axis === "column" ? grid.columnWidths : grid.rowHeights);

  function update(axis: Axis, sizes: number[]) {
    onChange?.(axis === "column" ? { ...grid, columnWidths: sizes } : { ...grid, rowHeights: sizes });
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>, axis: Axis, index: number) {
    if (!editable) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
    drag.current = { axis, index, start: axis === "column" ? event.clientX : event.clientY, sizes: sizesFor(axis) };
    setActive({ axis, index });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!current || !rect) return;
    const length = current.axis === "column" ? rect.width : rect.height;
    const position = current.axis === "column" ? event.clientX : event.clientY;
    // Always computed from the sizes at drag start, so moves never accumulate rounding drift.
    update(current.axis, moveDivider(current.sizes, current.index, (position - current.start) / length));
  }

  function endDrag() {
    drag.current = null;
    setActive(null);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>, axis: Axis, index: number) {
    const backward = axis === "column" ? "ArrowLeft" : "ArrowUp";
    const forward = axis === "column" ? "ArrowRight" : "ArrowDown";
    if (event.key !== backward && event.key !== forward) return;
    event.preventDefault();
    const step = (event.shiftKey ? 10 : 1) * KEY_STEP * (event.key === forward ? 1 : -1);
    update(axis, moveDivider(sizesFor(axis), index, step));
  }

  function divider(axis: Axis, position: number, index: number) {
    const sizes = sizesFor(axis);
    const isActive = active?.axis === axis && active.index === index;
    const isColumn = axis === "column";
    const label = isColumn ? `Line between columns ${index + 1} and ${index + 2}` : `Line between rows ${compartmentName(index, 0)[0]} and ${compartmentName(index + 1, 0)[0]}`;

    return (
      <div
        key={`${axis}-${index}`}
        role="separator"
        aria-orientation={isColumn ? "vertical" : "horizontal"}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position * 100)}
        aria-valuetext={`${percent(sizes[index])} and ${percent(sizes[index + 1])}`}
        tabIndex={0}
        data-axis={axis}
        data-index={index}
        onPointerDown={(event) => onPointerDown(event, axis, index)}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(event) => onKeyDown(event, axis, index)}
        onBlur={() => drag.current === null && setActive(null)}
        className={cx(
          "group absolute z-10 flex touch-none items-center justify-center outline-none",
          isColumn ? "inset-y-0 w-4 -translate-x-1/2 cursor-col-resize" : "inset-x-0 h-4 -translate-y-1/2 cursor-row-resize",
        )}
        style={isColumn ? { insetInlineStart: `${position * 100}%` } : { top: `${position * 100}%` }}
      >
        <span
          aria-hidden
          className={cx(
            "rounded-full transition-colors",
            isColumn ? "h-full w-0.5" : "h-0.5 w-full",
            isActive ? "bg-accent-500" : "bg-transparent group-hover:bg-accent-400 group-focus-visible:bg-accent-500",
          )}
        />
        {isActive && (
          <span className="pointer-events-none absolute whitespace-nowrap rounded-md bg-background-primary-default px-1.5 py-0.5 text-caption-1-semibold text-text-primary shadow-md">
            {percent(sizes[index])} · {percent(sizes[index + 1])}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      dir="ltr"
      className={cx("relative w-full select-none overflow-hidden rounded-2xl border border-border-button-default", className)}
    >
      <div
        className="grid size-full gap-0.5 bg-separator-border"
        style={{
          gridTemplateColumns: grid.columnWidths.map((w) => `${w}fr`).join(" "),
          gridTemplateRows: grid.rowHeights.map((h) => `${h}fr`).join(" "),
        }}
      >
        {grid.rowHeights.flatMap((_, row) =>
          grid.columnWidths.map((_, column) => {
            const key = compartmentKey(row, column);
            const name = compartmentName(row, column);
            const label = grid.labels[key];
            const isSelected = selected?.row === row && selected.column === column;
            const tracked = isCompartmentTracked(grid, key);
            const state = stateOf?.(key);
            const status = tracked ? (state ? STATE_TEXT[state] : null) : "Ignored";
            const statusChipColor = tracked && state ? statusColor({ kind: "shelf", value: state }) : "gray";
            return (
              <button
                key={compartmentKey(row, column)}
                type="button"
                disabled={!onSelect}
                aria-pressed={onSelect ? isSelected : undefined}
                aria-label={`Compartment ${name}${label ? `: ${label}` : ""}${status ? `, ${status}` : ""}`}
                onClick={() => onSelect?.({ row, column })}
                className={cx(
                  "@container flex min-h-0 min-w-0 flex-col items-start justify-between gap-1 overflow-hidden p-2 text-start outline-none",
                  tracked ? "bg-background-primary-default" : "bg-background-secondary-default",
                  onSelect && "cursor-pointer hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring",
                  isSelected && "bg-background-tertiary-default ring-2 ring-inset ring-accent-500 hover:bg-background-tertiary-default",
                )}
              >
                <span className="flex w-full flex-wrap items-start justify-between gap-1">
                  <span className="text-caption-1-semibold text-text-tertiary">{name}</span>
                  {status && (
                    <>
                      {/* Wide cells show the word; narrow cells a coloured dot (the word stays in the aria-label). */}
                      <Chip variant="caption" color={statusChipColor} className="hidden @[6rem]:inline-flex">
                        {status}
                      </Chip>
                      <Chip
                        aria-hidden
                        variant="caption"
                        color={statusChipColor}
                        className="size-2.5 rounded-full p-0 @[6rem]:hidden"
                      />
                    </>
                  )}
                </span>
                {label && (
                  <span className={cx("line-clamp-2 text-body-2-medium", tracked ? "text-text-primary" : "text-text-tertiary")}>
                    {label}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
      {editable && dividerPositions(grid.columnWidths).map((position, index) => divider("column", position, index))}
      {editable && dividerPositions(grid.rowHeights).map((position, index) => divider("row", position, index))}
    </div>
  );
}
