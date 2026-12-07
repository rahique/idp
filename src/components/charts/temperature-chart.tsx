"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toDisplayTemperature, type TemperatureUnit } from "@/core/services/units";

export interface TemperaturePoint {
  at: number;
  temperatureC: number | null;
  /** One value per probe (probe 1 first). Empty for a single sensor. */
  probesC?: (number | null)[];
}

/** Colors for the probe lines, cycling past five. */
const SERIES_COLORS = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
];

const round = (value: number | null | undefined, unit: TemperatureUnit) =>
  value === null || value === undefined ? null : Math.round(toDisplayTemperature(value, unit) * 10) / 10;

/**
 * Temperature with the acceptable band shaded: one line per probe when the box has
 * several, otherwise a single line. Purely presentational.
 */
export function TemperatureChart({
  points,
  minC,
  maxC,
  unit = "C",
  formatTick,
}: {
  points: TemperaturePoint[];
  /** Stored °C; drawn in `unit`. */
  minC: number;
  maxC: number;
  unit?: TemperatureUnit;
  formatTick: (epochMs: number) => string;
}) {
  const probeCount = Math.max(0, ...points.map((point) => point.probesC?.length ?? 0));
  const series =
    probeCount > 1
      ? Array.from({ length: probeCount }, (_, index) => ({ key: `probe${index}`, label: `Probe ${index + 1}` }))
      : [{ key: "temperature", label: "Temperature" }];

  const shown = points.map((point) => {
    const row: Record<string, number | null> = { at: point.at };
    if (probeCount > 1) {
      for (let index = 0; index < probeCount; index++) row[`probe${index}`] = round(point.probesC?.[index], unit);
    } else {
      row.temperature = round(point.temperatureC, unit);
    }
    return row;
  });

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={shown} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="var(--color-separator-border)" vertical={false} />
          <ReferenceArea y1={toDisplayTemperature(minC, unit)} y2={toDisplayTemperature(maxC, unit)} fill="var(--color-chart-1)" fillOpacity={0.08} />
          <XAxis
            dataKey="at"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={formatTick}
            stroke="var(--color-text-tertiary)"
            tickLine={false}
            fontSize={12}
          />
          <YAxis unit="°" stroke="var(--color-text-tertiary)" tickLine={false} axisLine={false} fontSize={12} />
          <Tooltip
            labelFormatter={(value) => formatTick(Number(value))}
            formatter={(value, name) => [`${Number(value).toFixed(1)} °${unit}`, name]}
            contentStyle={{
              background: "var(--color-background-primary-default)",
              border: "1px solid var(--color-border-button-default)",
              borderRadius: 12,
            }}
          />
          {series.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />}
          {series.map((line, index) => (
            <Line
              key={line.key}
              dataKey={line.key}
              name={line.label}
              stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
