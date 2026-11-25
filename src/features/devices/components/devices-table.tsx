"use client";

import { useState } from "react";
import Link from "next/link";
import { RiAddLine, RiCpuLine, RiLinkUnlinkM } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "@/components/base/table/table";
import { Board } from "@/components/boards/board";
import { EmptyState } from "@/components/boards/empty-state";
import { StatusChip } from "@/components/boards/status-chip";
import { PageHeader } from "@/components/layout/page-header";
import type { Box } from "@/core/domain/box";
import { DEFAULT_STALE_AFTER_MS, evaluateConnection } from "@/core/services/connection-status";
import { RemoveBoxDialog } from "@/features/boxes/components/remove-box-dialog";
import { useBoxes } from "@/features/boxes/hooks/use-boxes";
import { formatDateTime } from "@/features/monitoring/format";
import { useFleetTelemetry } from "@/features/monitoring/hooks/use-fleet-telemetry";
import { useNow } from "@/hooks/use-now";

/** "3 min ago", "just now". */
function ago(at: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

export function DevicesTable() {
  const boxes = useBoxes();
  const [unpairing, setUnpairing] = useState<Box | null>(null);

  return (
    <>
      <PageHeader
        title="Devices"
        description="The ESP32 in each connected box. A device counts as offline when it has sent nothing for 2 minutes."
        actions={
          <ButtonLink href="/shelves?connect=1" leadingIcon={RiAddLine}>
            Connect box
          </ButtonLink>
        }
      />
      {boxes.status === "loading" ? (
        <Skeleton className="h-48 w-full rounded-3xl" />
      ) : boxes.status === "error" ? (
        <p className="text-body-regular text-text-error-primary">Couldn&apos;t load your devices: {boxes.error.message}</p>
      ) : boxes.data.length === 0 ? (
        <EmptyState
          icon={RiCpuLine}
          title="No devices"
          description="Each box you connect brings its ESP32 here."
          action={<ButtonLink href="/shelves?connect=1" leadingIcon={RiAddLine}>Connect box</ButtonLink>}
        />
      ) : (
        <DeviceRows boxes={boxes.data} onUnpair={setUnpairing} />
      )}
      <RemoveBoxDialog box={unpairing} onClose={() => setUnpairing(null)} />
    </>
  );
}

function DeviceRows({ boxes, onUnpair }: { boxes: Box[]; onUnpair: (box: Box) => void }) {
  const fleet = useFleetTelemetry(boxes.map((box) => box.id));
  const now = useNow();

  return (
    <Board>
      <Table aria-label="Devices">
        <TableHeader>
          <TableColumn isRowHeader>Device ID</TableColumn>
          <TableColumn>Box</TableColumn>
          <TableColumn>Connection</TableColumn>
          <TableColumn>Last reading</TableColumn>
          <TableColumn>Actions</TableColumn>
        </TableHeader>
        <TableBody>
          {boxes.map((box) => {
            const snapshot = fleet.latest.get(box.id);
            const loaded = fleet.latest.has(box.id);
            const connection = evaluateConnection(snapshot?.recordedAt ?? null, now, DEFAULT_STALE_AFTER_MS);
            return (
              <TableRow key={box.id} id={box.id}>
                <TableCell>
                  <span className="font-mono text-body-2-regular" dir="ltr">
                    {box.deviceId}
                  </span>
                </TableCell>
                <TableCell>
                  <Link href={`/boxes/${encodeURIComponent(box.id)}`} className="text-text-primary hover:underline">
                    {box.name}
                  </Link>
                </TableCell>
                <TableCell>{loaded ? <StatusChip kind="connection" value={connection} variant="caption" /> : <Skeleton className="h-5 w-14" />}</TableCell>
                <TableCell>
                  {snapshot ? (
                    <span className="flex flex-col">
                      <span>{ago(snapshot.recordedAt, now)}</span>
                      <span className="text-caption-1-regular text-text-tertiary">{formatDateTime(snapshot.recordedAt)}</span>
                    </span>
                  ) : loaded ? (
                    <span className="text-text-tertiary">Never</span>
                  ) : (
                    <Skeleton className="h-5 w-20" />
                  )}
                </TableCell>
                <TableCell>
                  <Button variant="secondary" size="small" leadingIcon={RiLinkUnlinkM} onClick={() => onUnpair(box)} aria-label={`Unpair ${box.deviceId}`}>
                    Unpair
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <p className="text-body-2-regular text-text-tertiary">
        Unpairing removes the box from your account; its readings stay in the database and it can be connected again with
        its code.
      </p>
    </Board>
  );
}
