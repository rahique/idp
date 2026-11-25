"use client";

import { useEffect, useState } from "react";
import { RiEqualizerLine, RiEyeLine, RiEyeOffLine, RiSave3Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { Board } from "@/components/boards/board";
import { StatusChip } from "@/components/boards/status-chip";
import type { Box } from "@/core/domain/box";
import type { Shelf } from "@/core/domain/shelf";
import {
  compartmentKey,
  compartmentName,
  equalTracks,
  isCompartmentTracked,
  setAllTracked,
  setCompartmentLabel,
  setCompartmentTracked,
  trackedCompartmentKeys,
  type ShelfGrid,
} from "@/core/domain/shelf-grid";
import { shelfReadingAt } from "@/core/domain/telemetry";
import { compartmentState, occupancySource } from "@/core/services/occupancy";
import { useLatestTelemetry } from "@/features/monitoring/hooks/use-latest-telemetry";
import { fieldErrors, shelfSchema } from "@/features/boxes/schemas/box-schemas";
import { useServices } from "@/providers/services-provider";
import { GridSizeFields } from "./grid-size-fields";
import { ShelfFields, type ShelfErrors } from "./shelf-fields";
import { ShelfGridCanvas, type CompartmentRef } from "./shelf-grid-canvas";

/**
 * Edits one shelf: its compartment grid (rows, columns, drag-to-resize lines,
 * compartment names, which compartments' empty/filled signal is tracked) and
 * its details. Live occupancy is shown on the grid while editing. Works on a draft; nothing is stored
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
  const latest = useLatestTelemetry(box.id);
  const reading = shelfReadingAt(latest.data, slot);
  const stateOf = latest.status === "ready" ? (key: string) => compartmentState(reading, key) : undefined;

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
  const selectedKey = selected ? compartmentKey(selected.row, selected.column) : null;
  const selectedTracked = selectedKey ? isCompartmentTracked(draft.grid, selectedKey) : false;
  const compartments = draft.grid.rowHeights.length * draft.grid.columnWidths.length;
  const trackedCount = trackedCompartmentKeys(draft.grid).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Board
          title="Layout"
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiEyeLine}
                onClick={() => setGrid(setAllTracked(draft.grid, true))}
                disabled={trackedCount === compartments}
              >
                Track all
              </Button>
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiEyeOffLine}
                onClick={() => setGrid(setAllTracked(draft.grid, false))}
                disabled={trackedCount === 0}
              >
                Ignore all
              </Button>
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
            </div>
          }
        >
          <GridSizeFields grid={draft.grid} onChange={setGrid} />
          <ShelfGridCanvas
            grid={draft.grid}
            onChange={setGrid}
            selected={selected}
            onSelect={setSelected}
            stateOf={stateOf}
            className="aspect-[16/9] max-h-[520px] min-h-64"
          />
          <p className="text-body-2-regular text-text-tertiary">
            {compartments} {compartments === 1 ? "compartment" : "compartments"}, {trackedCount} tracked for empty /
            filled. Drag the lines between rows or columns to resize them, or focus a line and use the arrow keys.
            Click a compartment to name it or to ignore its signal.
          </p>
        </Board>

        <div className="flex flex-col gap-4">
          <Board title={selectedName ? `Compartment ${selectedName}` : "Compartment"}>
            {selected && selectedKey ? (
              <>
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
                <div className="flex items-start justify-between gap-4 rounded-xl border border-border-button-default p-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-body-medium text-text-primary">Track empty / filled</span>
                    <span className="text-body-2-regular text-text-tertiary">
                      {selectedTracked
                        ? "Shows this compartment's status and alerts when it is empty."
                        : "Ignored: no status and no alerts for this compartment."}
                    </span>
                    {selectedTracked && stateOf && (
                      <span className="flex items-center gap-1.5 text-body-2-regular text-text-secondary">
                        Now: <StatusChip kind="shelf" value={stateOf(selectedKey)} variant="caption" />
                      </span>
                    )}
                  </div>
                  <Switch
                    aria-label={`Track empty / filled for ${selectedName}`}
                    isSelected={selectedTracked}
                    onChange={(tracked) => setGrid(setCompartmentTracked(draft.grid, selected.row, selected.column, tracked))}
                  />
                </div>
                {latest.status === "ready" && occupancySource(reading) === "shelf" && (
                  <p className="text-body-2-regular text-text-tertiary">
                    This box reports one empty/filled signal for the whole shelf, so tracked compartments share it.
                  </p>
                )}
              </>
            ) : (
              <p className="text-body-2-regular text-text-tertiary">
                Click a compartment in the layout to name it or to choose whether its empty/filled signal is tracked.
              </p>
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
