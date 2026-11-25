import { Chip, type ChipColor } from "@/components/base/badges/chip";
import type { DoorState, ShelfState } from "@/core/domain/telemetry";
import type { ConnectionStatus, TemperatureStatus } from "@/core/domain/status";

/**
 * Status → colour mapping for the whole app, in one place:
 * green normal/online, red critical/door open, amber warning, grey offline/unknown.
 */
type StatusKind =
  | { kind: "temperature"; value: TemperatureStatus }
  | { kind: "connection"; value: ConnectionStatus }
  | { kind: "door"; value: DoorState }
  | { kind: "shelf"; value: ShelfState };

const PRESENTATION: { [K in StatusKind["kind"]]: Record<Extract<StatusKind, { kind: K }>["value"], [string, ChipColor]> } = {
  temperature: { normal: ["Normal", "lime"], "too-low": ["Too cold", "yellow"], "too-high": ["Too warm", "rose"], unknown: ["No data", "gray"] },
  connection: { online: ["Online", "lime"], offline: ["Offline", "gray"], unknown: ["Unknown", "gray"] },
  door: { open: ["Door open", "rose"], closed: ["Door closed", "lime"], unknown: ["Door unknown", "gray"] },
  shelf: { filled: ["Shelf filled", "lime"], empty: ["Shelf empty", "yellow"], unknown: ["Shelf unknown", "gray"] },
};

export function StatusChip(props: StatusKind) {
  const [label, color] = (PRESENTATION[props.kind] as Record<string, [string, ChipColor]>)[props.value];
  return <Chip color={color}>{label}</Chip>;
}
