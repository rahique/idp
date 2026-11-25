"use client";

import Link from "next/link";
import { RiCheckboxCircleLine } from "@remixicon/react";
import { StatusChip } from "@/components/boards/status-chip";
import type { Alert } from "@/core/domain/alert";
import { formatTime } from "@/features/monitoring/format";

/** Conditions that are true right now, most severe first. */
export function ActiveAlertList({ alerts, limit }: { alerts: readonly Alert[]; limit?: number }) {
  if (alerts.length === 0) {
    return (
      <p className="flex items-center gap-2 text-body-2-regular text-text-secondary">
        <RiCheckboxCircleLine className="size-5 text-foreground-icon-tertiary" aria-hidden />
        Everything is normal.
      </p>
    );
  }

  const shown = limit ? alerts.slice(0, limit) : alerts;
  return (
    <ul className="flex flex-col divide-y divide-separator-border">
      {shown.map((alert, index) => (
        <li key={`${alert.boxId}:${alert.type}:${alert.shelfId ?? ""}:${alert.compartmentKey ?? ""}:${index}`}>
          <Link
            href={`/boxes/${encodeURIComponent(alert.boxId)}`}
            className="flex items-center gap-3 rounded-lg py-2.5 outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
          >
            <StatusChip kind="severity" value={alert.severity} variant="caption" />
            <span className="min-w-0 flex-1 truncate text-body-2-regular text-text-primary">{alert.message}</span>
            <span className="text-caption-1-regular text-text-tertiary">{formatTime(alert.triggeredAt)}</span>
          </Link>
        </li>
      ))}
      {limit && alerts.length > limit && (
        <li className="pt-2.5">
          <Link href="/alerts" className="text-body-2-medium text-text-secondary hover:text-text-primary">
            {alerts.length - limit} more on the Alerts page
          </Link>
        </li>
      )}
    </ul>
  );
}
