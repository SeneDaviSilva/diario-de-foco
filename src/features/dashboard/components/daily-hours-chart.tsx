"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatDuration } from "@/lib/utils";
import { buildDailyHoursSeriesFromTotals } from "../domain/dashboard-metrics";
import type { DailySecondsEntry } from "../services/dashboard-service";

interface DailyHoursChartProps {
  dailyTotals: DailySecondsEntry[];
  referenceDate: Date;
}

const RANGE_OPTIONS: readonly (7 | 14 | 30)[] = [7, 14, 30] as const;

export function DailyHoursChart({
  dailyTotals,
  referenceDate,
}: DailyHoursChartProps) {
  const [range, setRange] = React.useState<7 | 14 | 30>(7);

  const data = React.useMemo(
    () => buildDailyHoursSeriesFromTotals(dailyTotals, range, referenceDate),
    [dailyTotals, range, referenceDate],
  );

  const totalMinutes = React.useMemo(
    () => data.reduce((sum, item) => sum + item.minutes, 0),
    [data],
  );

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>Horas por dia</CardTitle>
          <CardDescription>
            Total nos últimos {range} dias:{" "}
            <span className="font-timer font-medium text-foreground">
              {formatDuration(totalMinutes)}
            </span>
          </CardDescription>
        </div>

        <div
          role="group"
          aria-label="Período do gráfico diário"
          className="inline-flex rounded-lg border border-border bg-surface-subtle p-0.5"
        >
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={range === option}
              onClick={() => setRange(option)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                range === option
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option}d
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--border)"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                interval={range === 30 ? 4 : range === 14 ? 1 : 0}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                tickFormatter={(value: number) => `${value}h`}
                allowDecimals={true}
              />
              <Tooltip
                cursor={{ fill: "var(--surface-subtle)", opacity: 0.65 }}
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "12px",
                  color: "var(--foreground)",
                  fontSize: "12px",
                }}
                formatter={(_value, _name, item) => {
                  const payload = item?.payload as { minutes?: number } | undefined;
                  return [formatDuration(payload?.minutes ?? 0), "Foco"];
                }}
              />
              <Bar
                dataKey="hours"
                fill="var(--focus)"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
