"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  Clock,
  Flame,
  Play,
  RefreshCw,
  Target,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDuration } from "@/lib/utils";
import {
  buildTaskSummary,
  buildWeeklySubjectGoalsFromTotals,
} from "../domain/dashboard-metrics";
import { useDashboard } from "../hooks/use-dashboard";
import { AnnualHeatmap } from "./annual-heatmap";
import { DailyHoursChart } from "./daily-hours-chart";
import { GoalsProgressCard } from "./goals-progress-card";
import { StudyNowHero } from "./study-now-hero";
import { TasksOverviewCard } from "./tasks-overview-card";
import { SubjectDistributionChart } from "./subject-distribution-chart";

export function DashboardView() {
  const {
    summary,
    subjects,
    tasks,
    dailyGoalMinutes,
    referenceDate,
    loading,
    error,
    refetch,
  } = useDashboard();

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((item) => [item.id, item])),
    [subjects],
  );

  const metrics = React.useMemo(() => {
    if (!referenceDate || !summary) {
      return null;
    }

    return {
      totals: summary.totals,
      streak: summary.streak,
      weeklyGoals: buildWeeklySubjectGoalsFromTotals(
        summary.subjectTotals.week,
        subjects,
      ),
      taskSummary: buildTaskSummary(tasks, referenceDate),
    };
  }, [summary, subjects, tasks, referenceDate]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Seu caderno de estudos"
        description="Acompanhe seu ritmo diário e comece uma sessão de foco em poucos cliques."
        action={
          <Button asChild variant="focus">
            <Link href="/foco">
              <Play className="size-4 fill-current" aria-hidden="true" />
              Começar a focar
            </Link>
          </Button>
        }
      />

      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </div>
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <Card className="border-destructive/30 bg-destructive/5">
          <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
            <p className="max-w-md text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      ) : metrics && referenceDate && summary ? (
        <>
          <StudyNowHero
            subjects={subjects}
            tasks={tasks}
            latestSubjectId={summary.latestSubjectId}
          />

          {/* KPIs */}
          <section
            aria-label="Resumo do tempo estudado"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="font-medium text-muted-foreground">
                  Hoje
                </CardDescription>
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-subtle text-muted-foreground">
                  <Clock className="size-4" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <CardTitle className="font-timer text-2xl font-semibold text-foreground sm:text-3xl">
                  {formatDuration(Math.floor(metrics.totals.todaySeconds / 60))}
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  {dailyGoalMinutes > 0
                    ? `Meta diária: ${formatDuration(dailyGoalMinutes)}`
                    : "Sem meta diária"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="font-medium text-muted-foreground">
                  Esta semana
                </CardDescription>
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-subtle text-muted-foreground">
                  <CalendarDays className="size-4" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <CardTitle className="font-timer text-2xl font-semibold text-foreground sm:text-3xl">
                  {formatDuration(Math.floor(metrics.totals.weekSeconds / 60))}
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Segunda a domingo
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="font-medium text-muted-foreground">
                  Este mês
                </CardDescription>
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-subtle text-muted-foreground">
                  <Target className="size-4" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <CardTitle className="font-timer text-2xl font-semibold text-foreground sm:text-3xl">
                  {formatDuration(Math.floor(metrics.totals.monthSeconds / 60))}
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Somente tempo focado
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="font-medium text-muted-foreground">
                  Sequência
                </CardDescription>
                <span className="flex size-8 items-center justify-center rounded-lg bg-focus-soft text-focus-strong">
                  <Flame className="size-4" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <CardTitle className="font-timer text-2xl font-semibold text-foreground sm:text-3xl">
                  {metrics.streak.currentStreak}{" "}
                  {metrics.streak.currentStreak === 1 ? "dia" : "dias"}
                </CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">
                  Recorde: {metrics.streak.longestStreak}{" "}
                  {metrics.streak.longestStreak === 1 ? "dia" : "dias"}
                  {metrics.streak.currentStreak > 0 &&
                  !metrics.streak.studiedToday
                    ? " · Estude hoje para manter"
                    : ""}
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Gráficos */}
          <div className="grid gap-4 lg:grid-cols-2">
            <DailyHoursChart
              dailyTotals={summary.dailyTotals}
              referenceDate={referenceDate}
            />
            <SubjectDistributionChart
              subjectTotals={summary.subjectTotals}
              subjects={subjects}
            />
          </div>

          {/* Metas e Tarefas */}
          <div className="grid gap-4 lg:grid-cols-2">
            <GoalsProgressCard
              todayMinutes={Math.floor(metrics.totals.todaySeconds / 60)}
              dailyGoalMinutes={dailyGoalMinutes}
              weeklyGoals={metrics.weeklyGoals}
            />
            <TasksOverviewCard
              summary={metrics.taskSummary}
              subjectMap={subjectMap}
              referenceDate={referenceDate}
            />
          </div>

          {/* Heatmap anual */}
          <AnnualHeatmap
            dailyTotals={summary.dailyTotals}
            referenceDate={referenceDate}
          />
        </>
      ) : null}
    </div>
  );
}
