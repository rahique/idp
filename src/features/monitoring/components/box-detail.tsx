"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiArrowLeftLine, RiDeleteBinLine, RiInboxLine, RiSettings3Line, RiStackLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { StatusChip } from "@/components/boards/status-chip";
import { TemperatureChart } from "@/components/charts/temperature-chart";
import { PageHeader } from "@/components/layout/page-header";
import type { Box } from "@/core/domain/box";
import type { TimeRangePreset } from "@/core/domain/telemetry";
import { BoxSettingsModal } from "@/features/boxes/components/box-settings-modal";
import { RemoveBoxDialog } from "@/features/boxes/components/remove-box-dialog";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { isShelfTracked } from "@/core/domain/shelf";
import { shelfReadingAt } from "@/core/domain/telemetry";
import { compartmentState } from "@/core/services/occupancy";
import { usePreferences, useTemperatureFormat } from "@/features/settings/hooks/use-preferences";
import { ShelfGridCanvas } from "@/features/shelves/components/shelf-grid-canvas";
import { ShelfStatusChips } from "@/features/shelves/components/shelf-status-chips";
import { useNow } from "@/hooks/use-now";
import { cx } from "@/utils/cx";
import { toBoxViewModel } from "../box-view-model";
import { formatDateTime, formatHumidity, formatTime, probeCount, probeSummary } from "../format";
import { evaluateTemperature } from "@/core/services/temperature-status";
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

function BoxDetailContent({ box }: { box: Box }) {
  const [range, setRange] = useState<TimeRangePreset>("24h");
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const router = useRouter();
  const latest = useLatestTelemetry(box.id);
  const history = useTelemetryHistory(box.id, range);
  const now = useNow();
  const view = toBoxViewModel(box, latest.data, now);
  const formatTemperature = useTemperatureFormat();
  const { preferences } = usePreferences();
  const hasHumidity = view.snapshot !== null && view.snapshot.humidityPct !== null;

  return (
    <>
      <PageHeader
        title={box.name}
        description={`${box.id} · ${box.location || "No location set"}`}
        actions={
          <>
            <StatusChip kind="connection" value={view.connection} />
            <Button variant="secondary" leadingIcon={RiSettings3Line} onClick={() => setEditing(true)}>
              Edit box
            </Button>
            <Button variant="secondary" leadingIcon={RiDeleteBinLine} onClick={() => setRemoving(true)}>
              Remove
            </Button>
          </>
        }
      />

      <div className={cx("grid gap-4 sm:grid-cols-2", hasHumidity ? "lg:grid-cols-3 2xl:grid-cols-5" : "xl:grid-cols-4")}>
        <Board title="Temperature">
          <p className="text-title-1-semibold text-text-primary">{formatTemperature(view.temperatureC)}</p>
          {probeCount(view.snapshot) > 1 && (
            <span className="text-caption-1-regular text-text-tertiary">{probeSummary(view.snapshot)}</span>
          )}
          <div className="flex items-center gap-2">
            <StatusChip kind="temperature" value={view.temperatureStatus} />
            <span className="text-caption-1-regular text-text-tertiary">
              Range {formatTemperature(box.thresholds.minC)} to {formatTemperature(box.thresholds.maxC)}
            </span>
          </div>
        </Board>
        {view.snapshot && hasHumidity && (
          <Board title="Humidity">
            <p className="text-title-1-semibold text-text-primary">{formatHumidity(view.snapshot.humidityPct)}</p>
            {view.snapshot.airTemperatureC !== null && (
              <span className="text-caption-1-regular text-text-tertiary">
                Air {formatTemperature(view.snapshot.airTemperatureC)}
              </span>
            )}
          </Board>
        )}
        <Board title="Door">
          <StatusChip kind="door" value={view.snapshot?.door ?? "unknown"} />
        </Board>
        <Board
          title="Shelf"
          actions={
            <ButtonLink href="/shelves" variant="ghost" size="small" leadingIcon={RiStackLine}>
              Edit
            </ButtonLink>
          }
        >
          <div className="flex flex-col gap-1.5">
            {box.shelves.map((shelf) => (
              <p key={shelf.id} className="text-body-2-regular text-text-secondary">
                {shelf.contents || shelf.name}
                {shelf.capacity ? ` · holds ${shelf.capacity}` : ""}
              </p>
            ))}
            <div className="flex flex-wrap gap-1.5">
              <ShelfStatusChips box={box} snapshot={view.snapshot} />
            </div>
            {box.shelves.every((shelf) => !isShelfTracked(shelf)) && (
              <p className="text-caption-1-regular text-text-tertiary">All compartments ignored</p>
            )}
          </div>
        </Board>
        <Board title="Last reading">
          <p className="text-headline-medium text-text-primary">
            {view.snapshot ? formatTime(view.snapshot.recordedAt) : "None yet"}
          </p>
          <span className="text-caption-1-regular text-text-tertiary">Taken by the sensor, not upload time</span>
        </Board>
      </div>

      {view.snapshot && probeCount(view.snapshot) > 1 && (
        <Board title="Temperature probes">
          <ul className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {view.snapshot.probesC.map((value, index) => (
              <li
                key={index}
                className="flex flex-col gap-1.5 rounded-xl border border-border-button-default bg-background-secondary-default p-3"
              >
                <span className="text-caption-1-semibold text-text-tertiary">Probe {index + 1}</span>
                <span className="text-title-3-semibold text-text-primary">{formatTemperature(value)}</span>
                <StatusChip kind="temperature" value={evaluateTemperature(value, box.thresholds)} />
              </li>
            ))}
          </ul>
        </Board>
      )}

      {box.shelves.map((shelf, slot) => (
        <Board
          key={shelf.id}
          title={`${shelf.name} layout`}
          actions={
            <ButtonLink href="/shelves" variant="ghost" size="small" leadingIcon={RiStackLine}>
              Edit layout
            </ButtonLink>
          }
        >
          <ShelfGridCanvas
            grid={shelf.grid}
            stateOf={view.snapshot ? (key) => compartmentState(shelfReadingAt(view.snapshot, slot), key) : undefined}
            className="h-64"
          />
        </Board>
      ))}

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
            points={history.data.map((s) => ({ at: s.recordedAt, temperatureC: s.temperatureC, probesC: s.probesC }))}
            minC={box.thresholds.minC}
            maxC={box.thresholds.maxC}
            unit={preferences.temperatureUnit}
            formatTick={range === "1h" || range === "24h" ? formatTime : formatDateTime}
          />
        )}
      </Board>
      <BoxSettingsModal box={editing ? box : null} onClose={() => setEditing(false)} />
      <RemoveBoxDialog box={removing ? box : null} onClose={() => setRemoving(false)} onRemoved={() => router.push("/")} />
    </>
  );
}
