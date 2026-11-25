"use client";

import { useState } from "react";
import { RiArrowLeftLine, RiInboxLine } from "@remixicon/react";
import { ButtonLink } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { StatusChip } from "@/components/boards/status-chip";
import { TemperatureChart } from "@/components/charts/temperature-chart";
import { PageHeader } from "@/components/layout/page-header";
import type { TimeRangePreset } from "@/core/domain/telemetry";
import { formatTemperature } from "@/core/services/units";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { useNow } from "@/hooks/use-now";
import { toBoxViewModel } from "../box-view-model";
import { formatDateTime, formatTime } from "../format";
import { useLatestTelemetry } from "../hooks/use-latest-telemetry";
import { useTelemetryHistory } from "../hooks/use-telemetry-history";

const RANGES: { id: TimeRangePreset; label: string }[] = [
  { id: "1h", label: "1 hour" },
  { id: "24h", label: "24 hours" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
];

export function BoxDetail({ boxId }: { boxId: string }) {
  const boxes = useBoxes();
  const box = boxes.data?.find((candidate) => candidate.id === boxId);

  if (boxes.status === "loading") return <Skeleton className="h-96 w-full" />;
  if (!box) {
    return (
      <EmptyState
        icon={RiInboxLine}
        title="Box not found"
        description={`No box with ID ${boxId} is linked to your account.`}
        action={<ButtonLink href="/" variant="secondary" leadingIcon={RiArrowLeftLine}>Back to overview</ButtonLink>}
      />
    );
  }
  return <BoxDetailContent box={box} />;
}

function BoxDetailContent({ box }: { box: NonNullable<ReturnType<typeof useBoxes>["data"]>[number] }) {
  const [range, setRange] = useState<TimeRangePreset>("24h");
  const latest = useLatestTelemetry(box.id);
  const history = useTelemetryHistory(box.id, range);
  const now = useNow();
  const view = toBoxViewModel(box, latest.data, now);

  return (
    <>
      <PageHeader
        title={box.name}
        description={`${box.id} · ${box.location || "No location set"}`}
        actions={<StatusChip kind="connection" value={view.connection} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Board title="Temperature">
          <p className="text-title-1-semibold text-text-primary">{formatTemperature(view.snapshot?.temperatureC ?? null)}</p>
          <div className="flex items-center gap-2">
            <StatusChip kind="temperature" value={view.temperatureStatus} />
            <span className="text-caption-1-regular text-text-tertiary">
              Range {formatTemperature(box.thresholds.minC)} to {formatTemperature(box.thresholds.maxC)}
            </span>
          </div>
        </Board>
        <Board title="Door">
          <StatusChip kind="door" value={view.snapshot?.door ?? "unknown"} />
        </Board>
        <Board title="Shelf">
          <StatusChip kind="shelf" value={view.snapshot?.shelf ?? "unknown"} />
        </Board>
        <Board title="Last reading">
          <p className="text-headline-medium text-text-primary">
            {view.snapshot ? formatTime(view.snapshot.recordedAt) : "None yet"}
          </p>
          <span className="text-caption-1-regular text-text-tertiary">Taken by the sensor, not upload time</span>
        </Board>
      </div>

      <Board
        title="Temperature history"
        actions={
          <SegmentedControl
            aria-label="Time range"
            selectedKeys={[range]}
            onSelectionChange={(keys) => {
              const next = [...keys][0];
              if (next) setRange(next as TimeRangePreset);
            }}
          >
            {RANGES.map((option) => (
              <SegmentedControlItem key={option.id} id={option.id}>
                {option.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        }
      >
        {history.status === "loading" ? (
          <Skeleton className="h-72 w-full" />
        ) : history.status === "error" ? (
          <p className="text-body-regular text-text-error-primary">Couldn&apos;t load history: {history.error.message}</p>
        ) : history.data.length === 0 ? (
          <EmptyState icon={RiInboxLine} title="No readings in this range" />
        ) : (
          <TemperatureChart
            points={history.data.map((s) => ({ at: s.recordedAt, temperatureC: s.temperatureC }))}
            minC={box.thresholds.minC}
            maxC={box.thresholds.maxC}
            formatTick={range === "1h" || range === "24h" ? formatTime : formatDateTime}
          />
        )}
      </Board>
    </>
  );
}
