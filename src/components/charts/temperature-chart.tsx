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

export interface TemperaturePoint {
  at: number;
  temperatureC: number | null;
}

/** Temperature line with the acceptable band shaded. Purely presentational. */
export function TemperatureChart({
  points,
  minC,
  maxC,
  formatTick,
}: {
  points: TemperaturePoint[];
  minC: number;
  maxC: number;
  formatTick: (epochMs: number) => string;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke="var(--color-separator-border)" vertical={false} />
          <ReferenceArea y1={minC} y2={maxC} fill="var(--color-chart-1)" fillOpacity={0.08} />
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
            formatter={(value) => [`${Number(value).toFixed(1)} °C`, "Temperature"]}
            contentStyle={{
              background: "var(--color-background-primary-default)",
              border: "1px solid var(--color-border-button-default)",
              borderRadius: 12,
            }}
          />
          <Line
            dataKey="temperatureC"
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
