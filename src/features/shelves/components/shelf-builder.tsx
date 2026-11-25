"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RiAddLine, RiArrowRightSLine, RiInboxLine, RiPencilLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { StatusChip } from "@/components/boards/status-chip";
import { PageHeader } from "@/components/layout/page-header";
import type { Box } from "@/core/domain/box";
import { shelfStateAt } from "@/core/domain/telemetry";
import { PairBoxModal } from "@/features/boxes/components/pair-box-modal";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { useLatestTelemetry } from "@/features/monitoring/hooks/use-latest-telemetry";
import { ShelfEditorModal, type ShelfTarget } from "./shelf-editor-modal";

/** Set up the shelves of connected boxes, and connect new boxes with their shelf. */
export function ShelfBuilder() {
  const boxes = useBoxes();
  const [connecting, setConnecting] = useState(false);
  const [editing, setEditing] = useState<ShelfTarget | null>(null);

  return (
    <>
      <PageHeader
        title="Shelf Builder"
        description="Describe what each box's shelf holds and choose which shelf signals to watch."
        actions={
          <Button leadingIcon={RiAddLine} onClick={() => setConnecting(true)}>
            Connect box
          </Button>
        }
      />

      {boxes.status === "loading" ? (
        <Skeleton className="h-48 w-full rounded-3xl" />
      ) : boxes.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load your boxes: {boxes.error.message}</p>
      ) : boxes.data.length === 0 ? (
        <EmptyState
          icon={RiInboxLine}
          title="No boxes connected"
          description="Connect a box with the code on its label and set up its shelf in the same step."
          action={<Button leadingIcon={RiAddLine} onClick={() => setConnecting(true)}>Connect box</Button>}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {boxes.data.map((box) => (
            <BoxShelves key={box.id} box={box} onEdit={(slot) => setEditing({ box, slot })} />
          ))}
        </div>
      )}

      <PairBoxModal isOpen={connecting} onOpenChange={setConnecting} />
      <ShelfEditorModal target={editing} onClose={() => setEditing(null)} />
      <Suspense>
        <OpenConnectFromUrl setConnecting={setConnecting} />
      </Suspense>
    </>
  );
}

function BoxShelves({ box, onEdit }: { box: Box; onEdit: (slot: number) => void }) {
  const latest = useLatestTelemetry(box.id);

  return (
    <Board
      title={
        <span className="flex flex-col">
          <span>{box.name}</span>
          <span className="text-caption-1-regular text-text-tertiary">
            {box.id}
            {box.location ? ` · ${box.location}` : ""}
          </span>
        </span>
      }
      actions={
        <ButtonLink href={`/boxes/${encodeURIComponent(box.id)}`} variant="ghost" size="small" trailingIcon={RiArrowRightSLine}>
          Box details
        </ButtonLink>
      }
    >
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {box.shelves.map((shelf, slot) => (
          <li key={shelf.id} className="flex flex-col gap-3 rounded-2xl border border-border-button-default p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-body-medium text-text-primary">{shelf.name}</span>
                <span className="text-body-2-regular text-text-secondary">{shelf.contents || "Nothing described yet"}</span>
              </div>
              <Button variant="secondary" size="small" leadingIcon={RiPencilLine} onClick={() => onEdit(slot)} aria-label={`Edit ${shelf.name}`}>
                Edit
              </Button>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-body-2-regular">
              <dt className="text-text-tertiary">Capacity</dt>
              <dd className="text-text-primary">{shelf.capacity ? `${shelf.capacity} ${shelf.capacity === 1 ? "item" : "items"}` : "Not set"}</dd>
              <dt className="text-text-tertiary">Empty / filled</dt>
              <dd>
                {shelf.monitorOccupancy ? (
                  latest.status === "loading" ? (
                    <Skeleton className="h-5 w-16" />
                  ) : (
                    <StatusChip kind="shelf" value={shelfStateAt(latest.data, slot)} />
                  )
                ) : (
                  <Chip color="gray">Ignored</Chip>
                )}
              </dd>
            </dl>
            {shelf.notes && <p className="text-body-2-regular text-text-tertiary">{shelf.notes}</p>}
          </li>
        ))}
      </ul>
    </Board>
  );
}

/** "/shelves?connect=1" (the overview's Connect box link) opens the dialog once. */
function OpenConnectFromUrl({ setConnecting }: { setConnecting: (open: boolean) => void }) {
  const params = useSearchParams();
  const router = useRouter();
  const requested = params.get("connect") === "1";

  useEffect(() => {
    if (!requested) return;
    setConnecting(true);
    router.replace("/shelves", { scroll: false });
  }, [requested, setConnecting, router]);

  return null;
}
