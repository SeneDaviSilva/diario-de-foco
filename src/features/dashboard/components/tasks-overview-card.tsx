"use client";

import Link from "next/link";
import { AlertTriangle, CalendarDays, CheckSquare, Play } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDueDateLabel } from "@/features/tasks/domain/task-rules";
import type { Subject } from "@/types/database";
import type { TaskSummary } from "../domain/dashboard-metrics";

interface TasksOverviewCardProps {
  summary: TaskSummary;
  subjectMap: Map<string, Subject>;
  referenceDate: Date;
}

export function TasksOverviewCard({
  summary,
  subjectMap,
  referenceDate,
}: TasksOverviewCardProps) {
  const {
    completedCount,
    inProgressCount,
    pendingCount,
    totalCount,
    completionRate,
    overdueTasks,
    upcomingTasks,
  } = summary;

  const completedPct = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;
  const inProgressPct = totalCount > 0 ? (inProgressCount / totalCount) * 100 : 0;
  const pendingPct = totalCount > 0 ? (pendingCount / totalCount) * 100 : 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2">
            <CheckSquare className="size-4 text-focus-strong" aria-hidden="true" />
            Tarefas e prazos
          </CardTitle>
          <CardDescription>
            {totalCount === 0
              ? "Nenhuma tarefa cadastrada."
              : `${completedCount} de ${totalCount} concluídas (${completionRate}%).`}
          </CardDescription>
        </div>
        <Link
          href="/tarefas"
          className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Ver todas
        </Link>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Barra proporcional Concluídas × Em andamento × Pendentes */}
        <div className="space-y-2">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
            {completedPct > 0 ? (
              <div
                className="bg-break"
                style={{ width: `${completedPct}%` }}
                title={`Concluídas: ${completedCount}`}
              />
            ) : null}
            {inProgressPct > 0 ? (
              <div
                className="bg-focus"
                style={{ width: `${inProgressPct}%` }}
                title={`Em andamento: ${inProgressCount}`}
              />
            ) : null}
            {pendingPct > 0 ? (
              <div
                className="bg-muted-foreground/45"
                style={{ width: `${pendingPct}%` }}
                title={`Pendentes: ${pendingCount}`}
              />
            ) : null}
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-break" aria-hidden="true" />
              Concluídas: <strong className="font-timer text-foreground">{completedCount}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-focus" aria-hidden="true" />
              Em andamento: <strong className="font-timer text-foreground">{inProgressCount}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-muted-foreground/45" aria-hidden="true" />
              Pendentes: <strong className="font-timer text-foreground">{pendingCount}</strong>
            </span>
          </div>
        </div>

        {/* Atrasadas */}
        {overdueTasks.length > 0 ? (
          <div className="space-y-2">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-destructive">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              Atrasadas ({overdueTasks.length})
            </h4>
            <ul className="space-y-2">
              {overdueTasks.slice(0, 4).map((task) => {
                const subject = subjectMap.get(task.subject_id);
                const due = formatDueDateLabel(task.due_date, task.status, referenceDate);
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {task.title}
                      </p>
                      <p className="truncate text-xs text-destructive">
                        {subject?.name ? `${subject.name} · ` : ""}
                        {due?.text}
                      </p>
                    </div>
                    <Link
                      href={`/foco?tarefa=${task.id}&materia=${task.subject_id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-focus-button px-2.5 py-1.5 text-xs font-medium text-focus-foreground hover:bg-focus-button-hover"
                    >
                      <Play className="size-3 fill-current" aria-hidden="true" />
                      Estudar
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {/* Próximos prazos */}
        <div className="space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            Próximos 14 dias
          </h4>
          {upcomingTasks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-4 text-center text-xs text-muted-foreground">
              Nenhum prazo próximo nos próximos 14 dias.
            </p>
          ) : (
            <ul className="space-y-2">
              {upcomingTasks.map((task) => {
                const subject = subjectMap.get(task.subject_id);
                const due = formatDueDateLabel(task.due_date, task.status, referenceDate);
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle/40 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {task.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {subject?.name ? `${subject.name} · ` : ""}
                        {due?.text}
                      </p>
                    </div>
                    <Link
                      href={`/foco?tarefa=${task.id}&materia=${task.subject_id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
                    >
                      <Play className="size-3 fill-current text-focus-strong" aria-hidden="true" />
                      Estudar
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
