import { Chip, type ChipColor, type ChipVariant } from "@/components/base/badges/chip";
import type { DoorState, ShelfState } from "@/core/domain/telemetry";
import type { ConnectionStatus, Severity, TemperatureStatus } from "@/core/domain/status";

/**
 * Status → colour mapping for the whole app, in one place:
 * green normal/online, red critical/door open, amber warning, grey offline/unknown.
 */
type StatusKind =
  | { kind: "temperature"; value: TemperatureStatus }
  | { kind: "connection"; value: ConnectionStatus }
  | { kind: "door"; value: DoorState }
  | { kind: "shelf"; value: ShelfState }
  | { kind: "severity"; value: Severity };

const PRESENTATION: { [K in StatusKind["kind"]]: Record<Extract<StatusKind, { kind: K }>["value"], [string, ChipColor]> } = {
  temperature: { normal: ["Normal", "lime"], "too-low": ["Too cold", "yellow"], "too-high": ["Too warm", "rose"], unknown: ["No data", "gray"] },
  connection: { online: ["Online", "lime"], offline: ["Offline", "gray"], unknown: ["Unknown", "gray"] },
  door: { open: ["Door open", "rose"], closed: ["Door closed", "lime"], unknown: ["Door unknown", "gray"] },
  shelf: { filled: ["Filled", "lime"], empty: ["Empty", "yellow"], unknown: ["No data", "gray"] },
  severity: { critical: ["Critical", "rose"], warning: ["Warning", "yellow"], info: ["Info", "neutral"] },
};

/** Colour for a status, for callers that render their own text. */
export function statusColor(props: StatusKind): ChipColor {
  return (PRESENTATION[props.kind] as Record<string, [string, ChipColor]>)[props.value][1];
}

/**
 * `prefix` names the subject ("Main shelf: Empty"); `text` replaces the
 * standard wording while keeping the status colour ("2 empty").
 */
export function StatusChip(props: StatusKind & { prefix?: string; text?: string; variant?: ChipVariant }) {
  const [label, color] = (PRESENTATION[props.kind] as Record<string, [string, ChipColor]>)[props.value];
  const body = props.text ?? label;
  return (
    <Chip color={color} variant={props.variant}>
      {props.prefix ? `${props.prefix}: ${body}` : body}
    </Chip>
  );
}
