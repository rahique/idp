"use client";

import { useState } from "react";
import { RiInboxLine } from "@remixicon/react";
import { Pagination } from "@/components/base/pagination/pagination";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "@/components/base/table/table";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { StatusChip } from "@/components/boards/status-chip";
import { PageHeader } from "@/components/layout/page-header";
import type { Box } from "@/core/domain/box";
import type { TimeRangePreset } from "@/core/domain/telemetry";
import { summarizeFleet } from "@/core/services/fleet-summary";
import { visibleAlerts, visibleEvents } from "@/core/services/visibility";
import { usePreferences } from "@/features/settings/hooks/use-preferences";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { formatDateTime } from "@/features/monitoring/format";
import { useFleetTelemetry } from "@/features/monitoring/hooks/use-fleet-telemetry";
import { useNow } from "@/hooks/use-now";
import { useServices } from "@/providers/services-provider";
import { useEventHistory } from "../hooks/use-event-history";
import { ActiveAlertList } from "./active-alert-list";

const RANGES: { id: TimeRangePreset; label: string }[] = [
  { id: "1h", label: "1 hour" },
  { id: "24h", label: "24 hours" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
];

const PAGE_SIZE = 20;

const sentenceCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const ALL = "all";

export function AlertsCenter() {
  const boxes = useBoxes();

  return (
    <>
      <PageHeader title="Alerts & events" description="What needs attention now, and what happened before." />
      {boxes.status === "loading" ? (
        <Skeleton className="h-64 w-full rounded-3xl" />
      ) : boxes.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load your boxes: {boxes.error.message}</p>
      ) : boxes.data.length === 0 ? (
        <EmptyState icon={RiInboxLine} title="No boxes connected" description="Alerts appear here once a box is connected." />
      ) : (
        <>
          <ActiveAlerts boxes={boxes.data} />
          <EventHistory boxes={boxes.data} />
        </>
      )}
    </>
  );
}

function ActiveAlerts({ boxes }: { boxes: Box[] }) {
  const services = useServices();
  const fleet = useFleetTelemetry(boxes.map((box) => box.id));
  const now = useNow();
  const { preferences } = usePreferences();
  const summary =
    services && fleet.ready ? summarizeFleet(boxes, fleet.latest, services.alerts, now, preferences.temperatureUnit) : null;
  const alerts = summary ? visibleAlerts(summary.alerts, preferences) : null;

  return (
    <Board title={alerts ? `Active now (${alerts.length})` : "Active now"}>
      {alerts ? <ActiveAlertList alerts={alerts} /> : <Skeleton className="h-20 w-full" />}
    </Board>
  );
}

function EventHistory({ boxes }: { boxes: Box[] }) {
  const [range, setRange] = useState<TimeRangePreset>("24h");
  const [boxFilter, setBoxFilter] = useState<string>(ALL);
  const [page, setPage] = useState(1);
  const selected = boxFilter === ALL ? boxes : boxes.filter((box) => box.id === boxFilter);
  const { preferences } = usePreferences();
  const history = useEventHistory(selected, range, preferences.temperatureUnit);
  const events =
    history.status === "ready" ? { ...history, data: visibleEvents(history.data, preferences) } : history;
  const boxName = (id: string) => boxes.find((box) => box.id === id)?.name ?? id;

  const total = events.data?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = events.data?.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE) ?? [];

  return (
    <Board
      title="Event history"
      actions={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {boxes.length > 1 && (
            <Select
              aria-label="Box"
              selectedKey={boxFilter}
              onSelectionChange={(key) => {
                setBoxFilter(String(key ?? ALL));
                setPage(1);
              }}
              size="sm"
            >
              <SelectItem id={ALL}>All boxes</SelectItem>
              {boxes.map((box) => (
                <SelectItem key={box.id} id={box.id}>
                  {box.name}
                </SelectItem>
              ))}
            </Select>
          )}
          <SegmentedControl
            aria-label="Time range"
            selectedKeys={[range]}
            onSelectionChange={(keys) => {
              const next = [...keys][0];
              if (next) {
                setRange(next as TimeRangePreset);
                setPage(1);
              }
            }}
          >
            {RANGES.map((option) => (
              <SegmentedControlItem key={option.id} id={option.id}>
                {option.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      }
    >
      {events.status === "loading" ? (
        <Skeleton className="h-64 w-full" />
      ) : events.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load history: {events.error.message}</p>
      ) : total === 0 ? (
        <EmptyState icon={RiInboxLine} title="Nothing happened in this period" />
      ) : (
        <>
          <p className="text-body-2-regular text-text-tertiary">
            {total} {total === 1 ? "event" : "events"}. Times are when the sensor took the reading, including readings
            uploaded later.
          </p>
          <Table aria-label="Event history" size="sm">
            <TableHeader>
              <TableColumn isRowHeader>Time</TableColumn>
              <TableColumn>Box</TableColumn>
              <TableColumn>Event</TableColumn>
              <TableColumn>Severity</TableColumn>
            </TableHeader>
            <TableBody>
              {rows.map((event) => (
                <TableRow key={event.id}>
                  <TableCell>{formatDateTime(event.at)}</TableCell>
                  <TableCell>{boxName(event.boxId)}</TableCell>
                  <TableCell>{sentenceCase(event.message.replace(`${boxName(event.boxId)}: `, ""))}</TableCell>
                  <TableCell>
                    <StatusChip kind="severity" value={event.severity} variant="caption" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pages > 1 && <Pagination page={current} totalPages={pages} onChange={setPage} />}
        </>
      )}
    </Board>
  );
}
