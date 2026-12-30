"use client";

import Link from "next/link";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { StatusChip } from "@/components/boards/status-chip";
import type { Box } from "@/core/domain/box";
import { ShelfStatusChips } from "@/features/shelves/components/shelf-status-chips";
import { useTemperatureFormat } from "@/features/settings/hooks/use-preferences";
import { useNow } from "@/hooks/use-now";
import { toBoxViewModel } from "../box-view-model";
import { formatHumidity, formatTime, probeCount, probeSummary } from "../format";
import { useLatestTelemetry } from "../hooks/use-latest-telemetry";

/** Overview card: box-level temperature and door, plus each monitored shelf. */
export function BoxCard({ box }: { box: Box }) {
  const latest = useLatestTelemetry(box.id);
  const now = useNow();
  const view = toBoxViewModel(box, latest.data, now);
  const formatTemperature = useTemperatureFormat();

  return (
    <Link
      href={`/boxes/${encodeURIComponent(box.id)}`}
      className="flex h-full flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 outline-none transition-colors hover:border-border-button-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <p className="truncate text-headline-medium text-text-primary">{box.name}</p>
          <p className="text-caption-1-regular text-text-tertiary">{box.id}</p>
        </div>
        <StatusChip kind="connection" value={view.connection} />
      </div>

      {latest.status === "loading" ? (
        <Skeleton className="h-10 w-28" />
      ) : latest.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load readings.</p>
      ) : (
        <div className="flex flex-col">
          <p className="text-title-1-semibold text-text-primary">{formatTemperature(view.temperatureC)}</p>
          {probeCount(view.snapshot) > 1 && (
            <p className="text-caption-1-regular text-text-tertiary">{probeSummary(view.snapshot)}</p>
          )}
          {view.snapshot && view.snapshot.humidityPct !== null && (
            <p className="text-caption-1-regular text-text-tertiary">Humidity {formatHumidity(view.snapshot.humidityPct)}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <StatusChip kind="temperature" value={view.temperatureStatus} />
        <StatusChip kind="door" value={view.snapshot?.door ?? "unknown"} />
        <ShelfStatusChips box={box} snapshot={view.snapshot} />
      </div>

      <p className="mt-auto text-caption-1-regular text-text-tertiary">
        Last reading: {view.snapshot ? formatTime(view.snapshot.recordedAt) : "none yet"}
      </p>
    </Link>
  );
}
