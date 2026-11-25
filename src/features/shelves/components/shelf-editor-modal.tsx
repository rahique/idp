"use client";

import { useState, type FormEvent } from "react";
import { RiStackLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { toast } from "@/components/base/toast/toast";
import type { Box } from "@/core/domain/box";
import type { Shelf } from "@/core/domain/shelf";
import { fieldErrors, shelfSchema } from "@/features/boxes/schemas/box-schemas";
import { useServices } from "@/providers/services-provider";
import { ShelfFields, type ShelfErrors } from "./shelf-fields";

export interface ShelfTarget {
  box: Box;
  slot: number;
}

/** Edits one shelf of a connected box. */
export function ShelfEditorModal({ target, onClose }: { target: ShelfTarget | null; onClose: () => void }) {
  return (
    <Modal isOpen={target !== null} onOpenChange={(open) => !open && onClose()}>
      {/* Keyed so each shelf opens with fresh form state. */}
      {target && <ShelfEditorForm key={`${target.box.id}:${target.slot}`} target={target} onClose={onClose} />}
    </Modal>
  );
}

function ShelfEditorForm({ target, onClose }: { target: ShelfTarget; onClose: () => void }) {
  const services = useServices();
  const { box, slot } = target;
  const [shelf, setShelf] = useState<Shelf>(box.shelves[slot]);
  const [errors, setErrors] = useState<ShelfErrors>({});
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!services) return;
    const parsed = shelfSchema.safeParse(shelf);
    if (!parsed.success) {
      setErrors(fieldErrors<keyof Shelf>(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const shelves = box.shelves.map((existing, index) => (index === slot ? parsed.data : existing));
      await services.boxes.saveBox({ ...box, shelves });
      toast.success("Shelf saved");
      onClose();
    } catch (cause) {
      toast.error("Couldn't save the shelf", { description: cause instanceof Error ? cause.message : undefined });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <ModalHeader icon={RiStackLine} title="Edit shelf" description={`${box.name} · ${box.id}`} />
      <ModalBody>
        <ShelfFields value={shelf} onChange={(patch) => setShelf((current) => ({ ...current, ...patch }))} errors={errors} />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save shelf"}
        </Button>
      </ModalFooter>
    </form>
  );
}
