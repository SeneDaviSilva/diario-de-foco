"use client";

import Link from "next/link";
import { CheckCircle2, Target } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatDuration } from "@/lib/utils";
import type { WeeklyGoalProgress } from "../domain/dashboard-metrics";

interface GoalsProgressCardProps {
  todayMinutes: number;
  dailyGoalMinutes: number;
  weeklyGoals: WeeklyGoalProgress[];
}

export function GoalsProgressCard({
  todayMinutes,
  dailyGoalMinutes,
  weeklyGoals,
}: GoalsProgressCardProps) {
  const hasDailyGoal = dailyGoalMinutes > 0;
  const dailyPct = hasDailyGoal
    ? Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100))
    : 0;
  const dailyAchieved = hasDailyGoal && todayMinutes >= dailyGoalMinutes;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Target className="size-4 text-focus-strong" aria-hidden="true" />
            Metas de estudo
          </CardTitle>
          <CardDescription>
            Acompanhe sua meta diária e as metas semanais por matéria.
          </CardDescription>
        </div>
        <Link
          href="/configuracoes"
          className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Ajustar
        </Link>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Meta diária */}
        <div className="rounded-xl border border-border bg-surface-subtle/50 p-4">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              {dailyAchieved ? (
                <CheckCircle2 className="size-4 text-break-strong" aria-hidden="true" />
              ) : null}
              Meta diária
            </span>
            <span className="font-timer text-xs text-muted-foreground">
              <strong className="font-semibold text-foreground">
                {formatDuration(todayMinutes)}
              </strong>{" "}
              {hasDailyGoal ? `/ ${formatDuration(dailyGoalMinutes)}` : "(sem meta)"}
            </span>
          </div>
          {hasDailyGoal ? (
            <>
              <div
                role="progressbar"
                aria-label="Progresso da meta diária"
                aria-valuenow={dailyPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-border/80"
              >
                <div
                  className={cn(
                    "h-full rounded-full transition-[width] duration-300",
                    dailyAchieved ? "bg-break" : "bg-focus",
                  )}
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {dailyAchieved
                  ? "Meta diária concluída! Excelente consistência."
                  : `Faltam ${formatDuration(dailyGoalMinutes - todayMinutes)} para concluir hoje (${dailyPct}%).`}
              </p>
            </>
          ) : null}
        </div>

        {/* Metas semanais */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Metas semanais (seg–dom)
            </h4>
            <Link
              href="/materias"
              className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Editar matérias
            </Link>
          </div>

          {weeklyGoals.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-xs text-muted-foreground">
              Nenhuma matéria com meta semanal definida. Configure em{" "}
              <Link href="/materias" className="font-medium text-foreground underline">
                Matérias
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-3.5">
              {weeklyGoals.map((goal) => (
                <li key={goal.subjectId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: goal.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-foreground">
                        {goal.name}
                      </span>
                    </span>
                    <span className="font-timer shrink-0 text-xs text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        {formatDuration(goal.completedMinutes)}
                      </strong>{" "}
                      / {formatDuration(goal.goalMinutes)} ({goal.rawPercentage}%)
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Meta semanal de ${goal.name}`}
                    aria-valuenow={goal.percentage}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle"
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${goal.percentage}%`,
                        backgroundColor: goal.achieved
                          ? "var(--break)"
                          : goal.color,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
