"use client";

import { useState, type FormEvent } from "react";
import { RiLink } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Divider } from "@/components/base/divider/divider";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { Input } from "@/components/base/input/input";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { toast } from "@/components/base/toast/toast";
import { createDefaultShelf, type Shelf } from "@/core/domain/shelf";
import { GridSizeFields } from "@/features/shelves/components/grid-size-fields";
import { ShelfFields, type ShelfErrors } from "@/features/shelves/components/shelf-fields";
import { useServices } from "@/providers/services-provider";
import { fieldErrors, pairBoxRequestSchema, shelfSchema } from "../schemas/box-schemas";

/**
 * Connects a physical box with the pairing code on its label and sets up its
 * shelf in the same step. The shelf can be changed later in the Shelf Builder.
 */
export function PairBoxModal({ isOpen, onOpenChange }: { isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange}>
      {/* Remounted on every open so the form always starts empty. */}
      {isOpen && <PairBoxForm onDone={() => onOpenChange(false)} />}
    </Modal>
  );
}

function PairBoxForm({ onDone }: { onDone: () => void }) {
  const services = useServices();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [shelf, setShelf] = useState<Shelf>(() => createDefaultShelf());
  const [codeError, setCodeError] = useState<string | null>(null);
  const [shelfErrors, setShelfErrors] = useState<ShelfErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const fade = useScrollFade();

  // Editing a field clears its error; the rest are re-checked on submit.
  const patchShelf = (patch: Partial<Shelf>) => {
    setShelf((current) => ({ ...current, ...patch }));
    setShelfErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof Shelf)[]) delete next[key];
      return next;
    });
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!services) return;

    const request = pairBoxRequestSchema.safeParse({ code, name });
    const shelfResult = shelfSchema.safeParse(shelf);
    setCodeError(request.success ? null : (request.error.issues[0]?.message ?? "Check the pairing code."));
    setShelfErrors(shelfResult.success ? {} : fieldErrors<keyof Shelf>(shelfResult.error));
    if (!request.success || !shelfResult.success) return;

    setSubmitting(true);
    try {
      const { boxId } = await services.pairing.pair(request.data.code, {
        name: request.data.name,
        shelves: [shelfResult.data],
      });
      toast.success("Box connected", { description: `${request.data.name || boxId} now appears on your dashboard.` });
      onDone();
    } catch (cause) {
      setCodeError(cause instanceof Error ? cause.message : "Connecting failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <ModalHeader
        icon={RiLink}
        title="Connect a box"
        description="Enter the pairing code shown on the box's display (or on its label), e.g. FRIDGE-A1B2-7K9P2Q, then set up its shelf."
      />
      {/* The body scrolls on short screens so the footer buttons always stay visible. */}
      <div className="relative min-h-0">
        <div onScroll={fade.onScroll} className="max-h-[min(62vh,620px)] overflow-y-auto">
          <ModalBody className="flex flex-col gap-5">
            <section className="flex flex-col gap-4">
              <Input
                label="Pairing code"
                placeholder="FRIDGE-XXXX-XXXXXX"
                autoFocus
                isRequired
                validationBehavior="aria"
                value={code}
                onChange={(value) => {
                  setCode(value.toUpperCase());
                  setCodeError(null);
                }}
                isInvalid={codeError !== null}
                errorMessage={codeError ?? undefined}
                inputDir="ltr"
              />
              <Input label="Box name" placeholder="Medicine Fridge" hint="Optional. You can change it later." value={name} onChange={setName} />
            </section>
            <Divider />
            <section className="flex flex-col gap-3">
              <h3 className="text-headline-medium text-text-primary">Shelf</h3>
              <GridSizeFields grid={shelf.grid} onChange={(grid) => patchShelf({ grid })} />
              <p className="text-body-2-regular text-text-tertiary">
                Resize and name the compartments, and add what&apos;s stored, in the Shelf Builder after connecting.
              </p>
              <ShelfFields compact value={shelf} onChange={patchShelf} errors={shelfErrors} />
            </section>
          </ModalBody>
        </div>
        <ScrollFade progress={fade.progress} />
      </div>
      <ModalFooter>
        <Button type="button" variant="secondary" onClick={onDone} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || !services}>
          {submitting ? "Connecting…" : "Connect box"}
        </Button>
      </ModalFooter>
    </form>
  );
}
