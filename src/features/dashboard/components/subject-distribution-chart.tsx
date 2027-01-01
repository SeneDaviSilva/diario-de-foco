"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatDuration } from "@/lib/utils";
import type { Subject } from "@/types/database";
import { buildSubjectDistributionFromTotals } from "../domain/dashboard-metrics";
import type { SubjectSecondsEntry } from "../services/dashboard-service";

interface SubjectDistributionChartProps {
  subjectTotals: {
    week: SubjectSecondsEntry[];
    month: SubjectSecondsEntry[];
    all: SubjectSecondsEntry[];
  };
  subjects: Subject[];
}

const PERIOD_OPTIONS = [
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
  { value: "all", label: "Tudo" },
] as const;

export function SubjectDistributionChart({
  subjectTotals,
  subjects,
}: SubjectDistributionChartProps) {
  const [period, setPeriod] = React.useState<"week" | "month" | "all">("week");

  const items = React.useMemo(
    () => buildSubjectDistributionFromTotals(subjectTotals[period], subjects),
    [subjectTotals, period, subjects],
  );

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>Distribuição por matéria</CardTitle>
          <CardDescription>
            Proporção do tempo focado entre suas disciplinas.
          </CardDescription>
        </div>

        <div
          role="group"
          aria-label="Período da distribuição por matéria"
          className="inline-flex rounded-lg border border-border bg-surface-subtle p-0.5"
        >
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={period === option.value}
              onClick={() => setPeriod(option.value)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                period === option.value
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-center">
        {items.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-surface-subtle/30 px-6 text-center text-sm text-muted-foreground">
            Nenhuma sessão registrada neste período ainda.
          </div>
        ) : (
          <div className="grid items-center gap-4 sm:grid-cols-2">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={items}
                    dataKey="minutes"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                  >
                    {items.map((entry) => (
                      <Cell key={entry.subjectId} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      color: "var(--foreground)",
                      fontSize: "12px",
                    }}
                    formatter={(value) => [
                      formatDuration(Number(value ?? 0)),
                      "Foco",
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <ul className="space-y-2.5">
              {items.slice(0, 6).map((item) => (
                <li
                  key={item.subjectId}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-foreground">{item.name}</span>
                  </span>
                  <span className="font-timer shrink-0 text-xs text-muted-foreground">
                    <strong className="font-semibold text-foreground">
                      {formatDuration(item.minutes)}
                    </strong>{" "}
                    ({item.percentage}%)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
