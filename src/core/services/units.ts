export type TemperatureUnit = "C" | "F";

/** Values are stored in °C; conversion happens only for display. */
export function toDisplayTemperature(celsius: number, unit: TemperatureUnit): number {
  return unit === "F" ? celsius * (9 / 5) + 32 : celsius;
}

export function formatTemperature(celsius: number | null, unit: TemperatureUnit = "C"): string {
  if (celsius === null) return "--";
  return `${toDisplayTemperature(celsius, unit).toFixed(1)}°${unit}`;
}

/** Converts a value entered in the user's unit back to °C for storage. */
export function fromDisplayTemperature(value: number, unit: TemperatureUnit): number {
  return unit === "F" ? Math.round(((value - 32) * (5 / 9)) * 100) / 100 : value;
}
