const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatTime = (epochMs: number) => timeFormatter.format(epochMs);
export const formatDateTime = (epochMs: number) => dateTimeFormatter.format(epochMs);

/** e.g. "55 %"; "--" without a humidity sensor. */
export const formatHumidity = (percent: number | null) => (percent === null ? "--" : `${Math.round(percent)} %`);

/** Number of temperature probes the box reports (0 or 1 = a single sensor). */
export const probeCount = (snapshot: { probesC: (number | null)[] } | null) => snapshot?.probesC.length ?? 0;

/** How many probes answered, e.g. "5 probes" or "4 of 5 probes reporting". */
export function probeSummary(snapshot: { probesC: (number | null)[] } | null): string {
  const total = probeCount(snapshot);
  const reporting = snapshot?.probesC.filter((value) => value !== null).length ?? 0;
  return reporting === total ? `${total} probes` : `${reporting} of ${total} probes reporting`;
}
