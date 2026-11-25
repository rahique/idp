import { StatusChip } from "@/components/boards/status-chip";
import type { Box } from "@/core/domain/box";
import type { Shelf } from "@/core/domain/shelf";
import { shelfReadingAt, type TelemetrySnapshot } from "@/core/domain/telemetry";
import { summarizeShelf } from "@/core/services/occupancy";

/** One shelf's occupancy from its tracked compartments; nothing when all are ignored. */
export function ShelfStatusChip({ shelf, snapshot, slot }: { shelf: Shelf; snapshot: TelemetrySnapshot | null; slot: number }) {
  const occupancy = summarizeShelf(shelf, shelfReadingAt(snapshot, slot));
  if (occupancy.ignored) return null;
  const emptyCount = occupancy.emptyKeys.length;
  const text = emptyCount > 0 ? `${emptyCount} empty` : undefined;
  return <StatusChip kind="shelf" value={occupancy.state} prefix={shelf.name} text={text} />;
}

/** Occupancy chips for every shelf of a box. */
export function ShelfStatusChips({ box, snapshot }: { box: Box; snapshot: TelemetrySnapshot | null }) {
  return box.shelves.map((shelf, slot) => <ShelfStatusChip key={shelf.id} shelf={shelf} snapshot={snapshot} slot={slot} />);
}
