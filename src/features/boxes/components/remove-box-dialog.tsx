"use client";

import { AlertDialog } from "@/components/base/modal/modal";
import { toast } from "@/components/base/toast/toast";
import type { Box } from "@/core/domain/box";
import { useServices } from "@/providers/services-provider";

/** Confirms, then unpairs a box. The device keeps its readings and can be paired again. */
export function RemoveBoxDialog({
  box,
  onClose,
  onRemoved,
}: {
  box: Box | null;
  onClose: () => void;
  /** Runs after a successful removal, e.g. to leave the removed box's page. */
  onRemoved?: () => void;
}) {
  const services = useServices();

  async function remove() {
    if (!services || !box) return;
    try {
      await services.pairing.unpair(box.id);
      toast.success(`${box.name} removed`);
      onRemoved?.();
    } catch (cause) {
      toast.error("Couldn't remove the box", { description: cause instanceof Error ? cause.message : undefined });
      throw cause; // keeps the dialog open
    }
  }

  return (
    <AlertDialog
      isOpen={box !== null}
      onOpenChange={(open) => !open && onClose()}
      title={`Remove ${box?.name ?? "box"}?`}
      description="It disappears from your dashboard and the device is unpaired. Its sensor history is kept, and you can pair it again with its code."
      confirmLabel="Remove box"
      pendingLabel="Removing…"
      onConfirm={remove}
    />
  );
}
