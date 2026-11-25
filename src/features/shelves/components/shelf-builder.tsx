"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RiAddLine, RiArrowRightSLine, RiInboxLine } from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { EmptyState } from "@/components/boards/empty-state";
import { StatusChip } from "@/components/boards/status-chip";
import { PageHeader } from "@/components/layout/page-header";
import type { Box } from "@/core/domain/box";
import { shelfStateAt } from "@/core/domain/telemetry";
import { PairBoxModal } from "@/features/boxes/components/pair-box-modal";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { useLatestTelemetry } from "@/features/monitoring/hooks/use-latest-telemetry";
import { ShelfEditor } from "./shelf-editor";

/** Lay out the shelf of a connected box, and connect new boxes. */
export function ShelfBuilder() {
  const boxes = useBoxes();
  const [connecting, setConnecting] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const list = boxes.data ?? [];
  // Fall back to the first box when nothing is chosen or the chosen box was removed.
  const box = list.find((candidate) => candidate.id === chosenId) ?? list[0] ?? null;

  return (
    <>
      <PageHeader
        title="Shelf Builder"
        description="Set out each box's shelf in rows and columns, size the compartments, and describe what it holds."
        actions={
          <Button leadingIcon={RiAddLine} onClick={() => setConnecting(true)}>
            Connect box
          </Button>
        }
      />

      {boxes.status === "loading" ? (
        <Skeleton className="h-96 w-full rounded-3xl" />
      ) : boxes.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load your boxes: {boxes.error.message}</p>
      ) : !box ? (
        <EmptyState
          icon={RiInboxLine}
          title="No boxes connected"
          description="Connect a box with the code on its label, then lay out its shelf here."
          action={<Button leadingIcon={RiAddLine} onClick={() => setConnecting(true)}>Connect box</Button>}
        />
      ) : (
        <>
          <BoxBar boxes={list} box={box} locked={dirty} onChoose={setChosenId} />
          {/* One editor per box/shelf; re-keyed so switching boxes starts from that box's saved shelf. */}
          <ShelfEditor key={`${box.id}:0`} box={box} slot={0} onDirtyChange={setDirty} />
        </>
      )}

      <PairBoxModal isOpen={connecting} onOpenChange={setConnecting} />
      <Suspense>
        <OpenConnectFromUrl setConnecting={setConnecting} />
      </Suspense>
    </>
  );
}

function BoxBar({
  boxes,
  box,
  locked,
  onChoose,
}: {
  boxes: Box[];
  box: Box;
  locked: boolean;
  onChoose: (id: string) => void;
}) {
  const latest = useLatestTelemetry(box.id);
  const shelf = box.shelves[0];

  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
      {boxes.length > 1 ? (
        <Select
          label="Box"
          selectedKey={box.id}
          onSelectionChange={(key) => key !== null && onChoose(String(key))}
          isDisabled={locked}
          className="min-w-64"
        >
          {boxes.map((candidate) => (
            <SelectItem key={candidate.id} id={candidate.id}>
              {candidate.name} · {candidate.id}
            </SelectItem>
          ))}
        </Select>
      ) : (
        <div className="flex flex-col">
          <span className="text-headline-medium text-text-primary">{box.name}</span>
          <span className="text-caption-1-regular text-text-tertiary">{box.id}</span>
        </div>
      )}
      <div className="flex items-center gap-2 pb-1.5">
        {shelf.monitorOccupancy ? (
          <StatusChip kind="shelf" value={shelfStateAt(latest.data, 0)} prefix={shelf.name} />
        ) : (
          <Chip color="gray">{shelf.name}: signal ignored</Chip>
        )}
      </div>
      {locked && boxes.length > 1 && (
        <span className="pb-2 text-body-2-regular text-text-tertiary">Save or discard to switch boxes.</span>
      )}
      <ButtonLink
        href={`/boxes/${encodeURIComponent(box.id)}`}
        variant="ghost"
        size="small"
        trailingIcon={RiArrowRightSLine}
        className="ms-auto"
      >
        Box details
      </ButtonLink>
    </div>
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
