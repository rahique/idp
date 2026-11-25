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
  compact = false,
}: {
  value: Shelf;
  /** Only what's needed while connecting; contents and notes are edited in the Shelf Builder. */
  compact?: boolean;
  /** Receives only the changed fields; the parent merges them with a functional update. */
  onChange: (patch: Partial<Shelf>) => void;
  errors?: ShelfErrors;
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
        <Input
        label="What's stored"
        placeholder="e.g. Insulin pens"
        value={value.contents}
        onChange={(v) => set("contents", v)}
        isInvalid={!!errors.contents}
        errorMessage={errors.contents}
      />
      )}
      {!compact && (
        <Input
        label="Notes"
        placeholder="e.g. Keep away from the door"
        value={value.notes}
        onChange={(v) => set("notes", v)}
        isInvalid={!!errors.notes}
        errorMessage={errors.notes}
      />
      )}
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
