import { StatusChip } from "@/components/boards/status-chip";
import type { Box } from "@/core/domain/box";
import { shelfStateAt, type TelemetrySnapshot } from "@/core/domain/telemetry";

/** Occupancy chips for a box's monitored shelves. Ignored shelves show nothing. */
export function ShelfStatusChips({ box, snapshot }: { box: Box; snapshot: TelemetrySnapshot | null }) {
  return box.shelves.map((shelf, slot) =>
    shelf.monitorOccupancy ? (
      <StatusChip key={shelf.id} kind="shelf" value={shelfStateAt(snapshot, slot)} prefix={shelf.name} />
    ) : null,
  );
}
