import type { ConnectionStatus } from "../domain/status";

/** A device counts as offline when nothing has arrived for this long. */
export const DEFAULT_STALE_AFTER_MS = 2 * 60 * 1000;

/**
 * The device talks to Firebase directly, so the dashboard never sees a
 * "disconnect". Connectivity is inferred from how old the last reading is.
 */
export function evaluateConnection(
  lastSeenAt: number | null,
  now: number,
  staleAfterMs: number = DEFAULT_STALE_AFTER_MS,
): ConnectionStatus {
  if (lastSeenAt === null) return "unknown";
  return now - lastSeenAt <= staleAfterMs ? "online" : "offline";
}
