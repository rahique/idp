"use client";

import { RiHammerLine } from "@remixicon/react";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { formatTemperature } from "@/core/services/units";
import { useBoxes } from "../hooks/use-boxes";

/**
 * Phase 1: lists configured boxes.
 * Phase 2 adds pairing by code, editing, deletion and the layout editor.
 */
export function BoxBuilder() {
  const boxes = useBoxes();

  return (
    <>
      <PageHeader title="Box Builder" description="Pair boxes, set their thresholds and arrange your dashboard." />

      <Board title="Your boxes">
        {boxes.status === "loading" ? (
          <Skeleton className="h-16 w-full" />
        ) : boxes.status === "error" ? (
          <p className="text-body-regular text-text-error-primary">{boxes.error.message}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-separator-border">
            {boxes.data.map((box) => (
              <li key={box.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="flex flex-col">
                  <span className="text-body-medium text-text-primary">{box.name}</span>
                  <span className="text-caption-1-regular text-text-tertiary">
                    {box.id} · {box.location || "No location"}
                  </span>
                </div>
                <span className="text-body-2-regular text-text-secondary">
                  {formatTemperature(box.thresholds.minC)} to {formatTemperature(box.thresholds.maxC)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Board>

      <EmptyState
        icon={RiHammerLine}
        title="Pairing and layout editor arrive in Phase 2"
        description="Add a box with its pairing code, edit thresholds, and drag boxes into your preferred layout."
      />
    </>
  );
}
