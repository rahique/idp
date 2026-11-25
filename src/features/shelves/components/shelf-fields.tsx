"use client";

import { Input } from "@/components/base/input/input";
import { NumberField } from "@/components/base/number-field/number-field";
import { Switch } from "@/components/base/switch/switch";
import type { Shelf } from "@/core/domain/shelf";
import { setAllTracked } from "@/core/domain/shelf-grid";

export type ShelfErrors = Partial<Record<keyof Shelf, string>>;

/**
 * The shelf's descriptive fields, shared by "Connect box" (compact) and the
 * Shelf Builder (full). Controlled: the parent owns the value.
 *
 * No min/max on the capacity field: out-of-range input is reported by the
 * schema instead of being silently clamped. Per-compartment empty/filled
 * tracking lives in the Shelf Builder's compartment panel; the compact form
 * offers one switch that sets it for every compartment.
 */
export function ShelfFields({
  value,
  onChange,
  errors = {},
  compact = false,
}: {
  value: Shelf;
  /** Receives only the changed fields; the parent merges them with a functional update. */
  onChange: (patch: Partial<Shelf>) => void;
  errors?: ShelfErrors;
  /** Only what's needed while connecting; contents and notes are edited in the Shelf Builder. */
  compact?: boolean;
}) {
  const set = <K extends keyof Shelf>(key: K, next: Shelf[K]) => onChange({ [key]: next } as Partial<Shelf>);

  return (
    // Container query: name and capacity sit side by side only when this form itself is wide enough,
    // whether it is in a dialog or the narrow Shelf Builder side panel.
    <div className="@container flex flex-col gap-4">
      <div className="grid gap-4 @lg:grid-cols-[1fr_180px]">
        <Input
          label="Shelf name"
          isRequired
          validationBehavior="aria"
          value={value.name}
          onChange={(v) => set("name", v)}
          isInvalid={!!errors.name}
          errorMessage={errors.name}
        />
        <NumberField
          label="Capacity"
          placeholder="Items"
          value={value.capacity ?? Number.NaN}
          onChange={(v) => set("capacity", Number.isNaN(v) ? null : v)}
          step={1}
          formatOptions={{ maximumFractionDigits: 0 }}
          isInvalid={!!errors.capacity}
          hint={errors.capacity ?? "How many items fit"}
        />
      </div>

      {!compact && (
        <>
          <Input
            label="What's stored"
            placeholder="e.g. Insulin pens"
            value={value.contents}
            onChange={(v) => set("contents", v)}
            isInvalid={!!errors.contents}
            errorMessage={errors.contents}
          />
          <Input
            label="Notes"
            placeholder="e.g. Keep away from the door"
            value={value.notes}
            onChange={(v) => set("notes", v)}
            isInvalid={!!errors.notes}
            errorMessage={errors.notes}
          />
        </>
      )}

      {compact && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-border-button-default p-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-body-medium text-text-primary">Track empty / filled</span>
            <span className="text-body-2-regular text-text-tertiary">
              For every compartment. You can ignore single compartments later in the Shelf Builder. Door and
              temperature alerts for the box always work.
            </span>
          </div>
          <Switch
            aria-label="Track empty / filled"
            isSelected={value.grid.ignored.length === 0}
            onChange={(selected) => set("grid", setAllTracked(value.grid, selected))}
          />
        </div>
      )}
    </div>
  );
}
