const timeFormatter = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export const formatTime = (epochMs: number) => timeFormatter.format(epochMs);
export const formatDateTime = (epochMs: number) => dateTimeFormatter.format(epochMs);
