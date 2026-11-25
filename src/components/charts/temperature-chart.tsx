"use client";

import {
  CartesianGrid,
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
}

/** Temperature line with the acceptable band shaded. Purely presentational. */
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
  const shown = points.map((point) => ({
    at: point.at,
    temperature: point.temperatureC === null ? null : Math.round(toDisplayTemperature(point.temperatureC, unit) * 10) / 10,
  }));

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
            formatter={(value) => [`${Number(value).toFixed(1)} °${unit}`, "Temperature"]}
            contentStyle={{
              background: "var(--color-background-primary-default)",
              border: "1px solid var(--color-border-button-default)",
              borderRadius: 12,
            }}
          />
          <Line
            dataKey="temperature"
            stroke="var(--color-chart-1)"
            strokeWidth={2}
            dot={false}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
