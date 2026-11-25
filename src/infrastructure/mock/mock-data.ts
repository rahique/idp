/**
 * DEVELOPMENT ONLY. Generated demo data used when NEXT_PUBLIC_DATA_SOURCE=mock.
 * Never imported by the Firebase code path.
 */
import { DEFAULT_THRESHOLDS, type Box } from "@/core/domain/box";
import { createDefaultShelf } from "@/core/domain/shelf";
import type { TelemetrySnapshot } from "@/core/domain/telemetry";

export const MOCK_BOXES: Box[] = [
  {
    id: "FRIDGE-A1B2",
    name: "Medicine Fridge",
    description: "Vaccines and insulin",
    location: "Lab 2.14",
    deviceId: "FRIDGE-A1B2",
    thresholds: DEFAULT_THRESHOLDS,
    shelves: [
      {
        ...createDefaultShelf(),
        name: "Main shelf",
        contents: "Insulin pens",
        capacity: 12,
        grid: { columnWidths: [0.4, 0.3, 0.3], rowHeights: [0.6, 0.4], labels: { "0-0": "Insulin", "1-2": "Spare" }, ignored: ["1-2"] },
      },
    ],
    createdAt: Date.UTC(2026, 10, 1),
  },
];

/** Deterministic pseudo-reading for a box at a moment in time. */
export function mockSnapshotAt(boxId: string, at: number): TelemetrySnapshot {
  const minutes = at / 60_000;
  // Slow drift around 5 °C with a compressor cycle, plus a brief excursion every ~6 hours.
  const base = 5 + 1.5 * Math.sin(minutes / 37) + 0.4 * Math.sin(minutes / 3.1);
  const excursion = Math.floor(minutes / 360) % 4 === 1 && minutes % 360 < 20 ? 4.5 : 0;
  const doorOpen = Math.floor(minutes) % 47 < 2;
  const shelfFilled = Math.floor(minutes / 180) % 5 !== 3;

  return {
    boxId,
    temperatureC: Math.round((base + excursion) * 10) / 10,
    door: doorOpen ? "open" : "closed",
    shelves: [{ state: shelfFilled ? "filled" : "empty", compartments: mockCompartments(minutes) }],
    deviceWarning: "none",
    recordedAt: at,
  };
}

/**
 * Demo per-compartment readings for any grid up to 10 × 10. Each compartment
 * empties now and then on its own cycle, so the UI shows a mix.
 */
function mockCompartments(minutes: number): Record<string, "filled" | "empty"> {
  const result: Record<string, "filled" | "empty"> = {};
  for (let row = 0; row < 10; row++) {
    for (let column = 0; column < 10; column++) {
      const period = 50 + ((row * 7 + column * 13) % 37);
      result[`${row}-${column}`] = Math.floor(minutes / period) % 6 === 2 ? "empty" : "filled";
    }
  }
  return result;
}
