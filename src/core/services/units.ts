export type TemperatureUnit = "C" | "F";

/** Values are stored in °C; conversion happens only for display. */
export function toDisplayTemperature(celsius: number, unit: TemperatureUnit): number {
  return unit === "F" ? celsius * (9 / 5) + 32 : celsius;
}

export function formatTemperature(celsius: number | null, unit: TemperatureUnit = "C"): string {
  if (celsius === null) return "--";
  return `${toDisplayTemperature(celsius, unit).toFixed(1)}°${unit}`;
}
