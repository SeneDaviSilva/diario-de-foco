"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatDuration } from "@/lib/utils";
import { buildAnnualHeatmapFromTotals } from "../domain/dashboard-metrics";
import type { DailySecondsEntry } from "../services/dashboard-service";

interface AnnualHeatmapProps {
  dailyTotals: DailySecondsEntry[];
  referenceDate: Date;
}

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-surface-subtle border-border/60",
  1: "bg-[#E5533D]/25 border-[#E5533D]/20",
  2: "bg-[#E5533D]/50 border-[#E5533D]/35",
  3: "bg-[#E5533D]/75 border-[#E5533D]/50",
  4: "bg-[#C83E29] border-[#B33522] dark:bg-[#F26B56] dark:border-[#E5533D]",
};

function formatDateKeyPtBr(dateKey: string): string {
  const [y, m, d] = dateKey.split("-");
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function AnnualHeatmap({ dailyTotals, referenceDate }: AnnualHeatmapProps) {
  const { weeks, months, totalActiveDays } = React.useMemo(
    () => buildAnnualHeatmapFromTotals(dailyTotals, referenceDate),
    [dailyTotals, referenceDate],
  );

  const monthByWeek = React.useMemo(
    () => new Map(months.map((item) => [item.weekIndex, item.label])),
    [months],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle>Mapa de calor do ano</CardTitle>
          <CardDescription>
            <span className="font-timer font-medium text-foreground">
              {totalActiveDays}
            </span>{" "}
            {totalActiveDays === 1 ? "dia ativo" : "dias ativos"} nos últimos 12 meses (semanas iniciando na segunda).
          </CardDescription>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>Menos</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className={cn("size-3 rounded-[3px] border", LEVEL_CLASSES[level])}
              aria-hidden="true"
            />
          ))}
          <span>Mais</span>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto pb-2">
          <div className="inline-flex min-w-max flex-col gap-1.5">
            {/* Linha dos meses */}
            <div className="flex gap-[3px] pl-8 text-[10px] text-muted-foreground">
              {weeks.map((_week, weekIndex) => (
                <div key={weekIndex} className="w-[12px] shrink-0 overflow-visible whitespace-nowrap">
                  {monthByWeek.get(weekIndex) ?? ""}
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {/* Rótulos Seg / Qua / Sex */}
              <div className="flex w-6 flex-col justify-between py-0.5 text-[10px] text-muted-foreground">
                <span>Seg</span>
                <span>Qua</span>
                <span>Sex</span>
              </div>

              {/* Colunas das semanas */}
              <div className="flex gap-[3px]" role="img" aria-label={`Mapa de calor de estudos dos últimos 12 meses com ${totalActiveDays} dias ativos`}>
                {weeks.map((week, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-[3px]">
                    {week.map((day) => {
                      const label = day.isFuture
                        ? `${formatDateKeyPtBr(day.dateKey)}: futuro`
                        : day.minutes > 0
                          ? `${formatDateKeyPtBr(day.dateKey)}: ${formatDuration(day.minutes)} focados`
                          : `${formatDateKeyPtBr(day.dateKey)}: sem registros`;
                      return (
                        <span
                          key={day.dateKey}
                          title={label}
                          aria-label={label}
                          className={cn(
                            "size-[12px] rounded-[3px] border",
                            day.isFuture
                              ? "border-transparent bg-transparent"
                              : LEVEL_CLASSES[day.level],
                          )}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
