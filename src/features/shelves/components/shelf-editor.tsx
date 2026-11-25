"use client";

import { useEffect, useState } from "react";
import { RiEqualizerLine, RiSave3Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { toast } from "@/components/base/toast/toast";
import { Board } from "@/components/boards/board";
import type { Box } from "@/core/domain/box";
import type { Shelf } from "@/core/domain/shelf";
import {
  compartmentKey,
  compartmentName,
  equalTracks,
  setCompartmentLabel,
  type ShelfGrid,
} from "@/core/domain/shelf-grid";
import { fieldErrors, shelfSchema } from "@/features/boxes/schemas/box-schemas";
import { useServices } from "@/providers/services-provider";
import { GridSizeFields } from "./grid-size-fields";
import { ShelfFields, type ShelfErrors } from "./shelf-fields";
import { ShelfGridCanvas, type CompartmentRef } from "./shelf-grid-canvas";

/**
 * Edits one shelf: its compartment grid (rows, columns, drag-to-resize lines,
 * compartment names) and its details. Works on a draft; nothing is stored
 * until Save.
 */
export function ShelfEditor({
  box,
  slot,
  onDirtyChange,
}: {
  box: Box;
  slot: number;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const services = useServices();
  const saved = box.shelves[slot];
  const [draft, setDraftState] = useState<Shelf>(saved);
  const [selected, setSelected] = useState<CompartmentRef | null>(null);
  const [errors, setErrors] = useState<ShelfErrors>({});
  const [saving, setSaving] = useState(false);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(saved);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const setDraft = (update: (current: Shelf) => Shelf) => setDraftState(update);

  const setGrid = (grid: ShelfGrid) => {
    setDraft((current) => ({ ...current, grid }));
    if (selected && (selected.row >= grid.rowHeights.length || selected.column >= grid.columnWidths.length)) {
      setSelected(null);
    }
  };

  async function save() {
    if (!services) return;
    const parsed = shelfSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof Shelf>(parsed.error));
      toast.error("Check the shelf details", { description: parsed.error.issues[0]?.message });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const shelves = box.shelves.map((existing, index) => (index === slot ? parsed.data : existing));
      await services.boxes.saveBox({ ...box, shelves });
      setDraftState(parsed.data); // trimmed values, so the form isn't left looking unsaved
      toast.success("Shelf saved");
    } catch (cause) {
      toast.error("Couldn't save the shelf", { description: cause instanceof Error ? cause.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setDraftState(saved);
    setSelected(null);
    setErrors({});
  }

  const selectedName = selected ? compartmentName(selected.row, selected.column) : null;
  const selectedLabel = selected ? (draft.grid.labels[compartmentKey(selected.row, selected.column)] ?? "") : "";
  const compartments = draft.grid.rowHeights.length * draft.grid.columnWidths.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Board
          title="Layout"
          actions={
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiEqualizerLine}
              onClick={() =>
                setGrid({
                  ...draft.grid,
                  columnWidths: equalTracks(draft.grid.columnWidths.length),
                  rowHeights: equalTracks(draft.grid.rowHeights.length),
                })
              }
            >
              Even out
            </Button>
          }
        >
          <GridSizeFields grid={draft.grid} onChange={setGrid} />
          <ShelfGridCanvas
            grid={draft.grid}
            onChange={setGrid}
            selected={selected}
            onSelect={setSelected}
            className="aspect-[16/9] max-h-[520px] min-h-64"
          />
          <p className="text-body-2-regular text-text-tertiary">
            {compartments} {compartments === 1 ? "compartment" : "compartments"}. Drag the lines between rows or columns
            to resize them, or focus a line and use the arrow keys. Click a compartment to name it.
          </p>
        </Board>

        <div className="flex flex-col gap-4">
          <Board title={selectedName ? `Compartment ${selectedName}` : "Compartment"}>
            {selected ? (
              <Input
                label="Name"
                placeholder="e.g. Insulin pens"
                value={selectedLabel}
                onChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    grid: setCompartmentLabel(current.grid, selected.row, selected.column, value),
                  }))
                }
                isInvalid={!!errors.grid}
                errorMessage={errors.grid}
                hint="Leave empty to show just its position."
              />
            ) : (
              <p className="text-body-2-regular text-text-tertiary">Click a compartment in the layout to name it.</p>
            )}
          </Board>

          <Board title="Shelf details">
            <ShelfFields
              value={draft}
              onChange={(patch) => {
                setDraft((current) => ({ ...current, ...patch }));
                setErrors((current) => {
                  const next = { ...current };
                  for (const key of Object.keys(patch) as (keyof Shelf)[]) delete next[key];
                  return next;
                });
              }}
              errors={errors}
            />
          </Board>
        </div>
      </div>

      <div className="sticky bottom-3 z-20 flex items-center justify-end gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3 shadow-md">
        <span className="me-auto text-body-2-regular text-text-secondary">
          {isDirty ? "You have unsaved changes." : "All changes saved."}
        </span>
        <Button variant="secondary" onClick={discard} disabled={!isDirty || saving}>
          Discard
        </Button>
        <Button leadingIcon={RiSave3Line} onClick={save} disabled={!isDirty || saving}>
          {saving ? "Saving…" : "Save shelf"}
        </Button>
      </div>
    </div>
  );
}
