"use client";

import { useState, type FormEvent } from "react";
import { RiSettings3Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { NumberField } from "@/components/base/number-field/number-field";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import type { Box } from "@/core/domain/box";
import { fromDisplayTemperature, toDisplayTemperature, type TemperatureUnit } from "@/core/services/units";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { useServices } from "@/providers/services-provider";
import { boxConfigSchema, type BoxConfigInput } from "../schemas/box-schemas";

type FieldErrors = Partial<Record<keyof BoxConfigInput, string>>;

/** The form shows the range in the user's unit; it is converted back to °C on save. */
function toForm(box: Box, unit: TemperatureUnit): BoxConfigInput {
  const show = (celsius: number) => Math.round(toDisplayTemperature(celsius, unit) * 10) / 10;
  return {
    name: box.name,
    description: box.description,
    location: box.location,
    minC: show(box.thresholds.minC),
    maxC: show(box.thresholds.maxC),
  };
}

/** Edits a box's name, location and temperature thresholds. */
export function BoxSettingsModal({ box, onClose }: { box: Box | null; onClose: () => void }) {
  return (
    <Modal isOpen={box !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Keyed so each box opens with fresh form state. */}
      {box && <BoxSettingsGate box={box} onClose={onClose} />}
    </Modal>
  );
}

/** The range is entered in the user's unit, so the form only starts once that unit is known. */
function BoxSettingsGate({ box, onClose }: { box: Box; onClose: () => void }) {
  const { ready, preferences } = usePreferences();
  if (!ready) return <ModalBody className="py-10"><Spinner size="md" /></ModalBody>;
  return <BoxSettingsForm key={`${box.id}:${preferences.temperatureUnit}`} box={box} onClose={onClose} />;
}

function BoxSettingsForm({ box, onClose }: { box: Box; onClose: () => void }) {
  const services = useServices();
  const unit = usePreferences().preferences.temperatureUnit;
  const [form, setForm] = useState<BoxConfigInput>(() => toForm(box, unit));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof BoxConfigInput>(key: K, value: BoxConfigInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!services) return;
    const parsed = boxConfigSchema.safeParse({
      ...form,
      minC: fromDisplayTemperature(form.minC, unit),
      maxC: fromDisplayTemperature(form.maxC, unit),
    });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof BoxConfigInput;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const { minC, maxC, ...details } = parsed.data;
      await services.boxes.saveBox({ ...box, ...details, thresholds: { minC, maxC } });
      toast.success("Box updated");
      onClose();
    } catch (cause) {
      toast.error("Couldn't save the box", { description: cause instanceof Error ? cause.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <ModalHeader icon={RiSettings3Line} title="Box settings" description={box.id} />
      <ModalBody className="flex flex-col gap-4">
        <Input label="Name" isRequired validationBehavior="aria" value={form.name} onChange={(v) => set("name", v)} isInvalid={!!errors.name} errorMessage={errors.name} />
        <Input label="Location" placeholder="Lab 2.14" value={form.location} onChange={(v) => set("location", v)} isInvalid={!!errors.location} errorMessage={errors.location} />
        <Input label="Description" placeholder="What's stored inside" value={form.description} onChange={(v) => set("description", v)} isInvalid={!!errors.description} errorMessage={errors.description} />
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label={`Minimum (°${unit})`}
            value={form.minC}
            onChange={(v) => set("minC", v)}
            step={0.1}
            formatOptions={{ maximumFractionDigits: 1 }}
            minValue={toDisplayTemperature(-40, unit)}
            maxValue={toDisplayTemperature(60, unit)}
            isInvalid={!!errors.minC}
            hint={errors.minC}
          />
          <NumberField
            label={`Maximum (°${unit})`}
            value={form.maxC}
            onChange={(v) => set("maxC", v)}
            step={0.1}
            formatOptions={{ maximumFractionDigits: 1 }}
            minValue={toDisplayTemperature(-40, unit)}
            maxValue={toDisplayTemperature(60, unit)}
            isInvalid={!!errors.maxC}
            hint={errors.maxC}
          />
        </div>
        <p className="text-body-2-regular text-text-tertiary">
          Readings outside this range show as too cold or too warm and raise an alert.
        </p>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </ModalFooter>
    </form>
  );
}
