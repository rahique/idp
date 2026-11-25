"use client";

import { Input } from "@/components/base/input/input";
import { NumberField } from "@/components/base/number-field/number-field";
import { Switch } from "@/components/base/switch/switch";
import type { Shelf } from "@/core/domain/shelf";

export type ShelfErrors = Partial<Record<keyof Shelf, string>>;

/**
 * The shelf form's fields, shared by "Connect box" and "Edit shelf" so both
 * always ask for the same things. Controlled: the parent owns the value.
 * No min/max on the number field: out-of-range input is reported by the
 * schema instead of being silently clamped.
 */
export function ShelfFields({
  value,
  onChange,
  errors = {},
}: {
  value: Shelf;
  /** Receives only the changed fields; the parent merges them with a functional update. */
  onChange: (patch: Partial<Shelf>) => void;
  errors?: ShelfErrors;
}) {
  const set = <K extends keyof Shelf>(key: K, next: Shelf[K]) => onChange({ [key]: next } as Partial<Shelf>);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Input
          label="Shelf name"
          isRequired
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
      <div className="flex items-start justify-between gap-4 rounded-xl border border-border-button-default p-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-body-medium text-text-primary">Track empty / filled</span>
          <span className="text-body-2-regular text-text-tertiary">
            When off, this shelf&apos;s sensor is ignored: no status and no &quot;shelf empty&quot; alerts. Door and
            temperature alerts for the box still work.
          </span>
        </div>
        <Switch
          aria-label="Track empty / filled"
          isSelected={value.monitorOccupancy}
          onChange={(selected) => set("monitorOccupancy", selected)}
        />
      </div>
    </div>
  );
}
