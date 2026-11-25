import type { Severity } from "./status";

export type AlertType =
  | "temperature-high"
  | "temperature-low"
  | "door-open"
  | "shelf-empty"
  | "device-offline";

/** An alert produced by evaluating the current state of a box. */
export interface Alert {
  type: AlertType;
  boxId: string;
  /** Set for shelf-level alerts only. */
  shelfId?: string;
  /** Set when a single compartment raised the alert ("row-column"). */
  compartmentKey?: string;
  severity: Severity;
  message: string;
  /** Timestamp of the reading that triggered the alert (epoch ms). */
  triggeredAt: number;
}
