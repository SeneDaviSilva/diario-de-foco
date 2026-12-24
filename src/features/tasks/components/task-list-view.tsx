"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Circle,
  Play,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Subject, Task, TaskStatus } from "@/types/database";
import { TASK_PRIORITY_META, TASK_STATUS_LABELS } from "../constants";
import { formatDueDateLabel } from "../domain/task-rules";
import { TaskActionsMenu } from "./task-actions-menu";

interface TaskListViewProps {
  tasks: Task[];
  subjectMap: Map<string, Subject>;
  onEdit: (task: Task) => void;
  onMove: (task: Task, targetStatus: TaskStatus) => void;
  onDelete: (task: Task) => void;
}

export function TaskListView({
  tasks,
  subjectMap,
  onEdit,
  onMove,
  onDelete,
}: TaskListViewProps) {
  return (
    <ul className="space-y-2.5" aria-label="Lista de tarefas">
      {tasks.map((task) => {
        const subject = subjectMap.get(task.subject_id);
        const priority = TASK_PRIORITY_META[task.priority];
        const due = formatDueDateLabel(task.due_date, task.status);
        const completed = task.status === "completed";

        return (
          <li
            key={task.id}
            className={cn(
              "group flex flex-col gap-3 rounded-2xl border bg-card p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
              due?.isOverdue
                ? "border-destructive/45 bg-destructive/[0.025]"
                : "border-border hover:border-border/80 hover:bg-card/90",
              completed && "opacity-75",
            )}
          >
            <div className="flex min-w-0 items-start gap-3">
              <button
                type="button"
                onClick={() =>
                  onMove(task, completed ? "pending" : "completed")
                }
                aria-label={
                  completed
                    ? `Marcar "${task.title}" como pendente`
                    : `Concluir "${task.title}"`
                }
                className={cn(
                  "mt-0.5 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  completed
                    ? "text-break-strong"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {completed ? (
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                ) : (
                  <Circle className="size-5" aria-hidden="true" />
                )}
              </button>

              <div className="min-w-0 space-y-1.5">
                <p
                  className={cn(
                    "font-medium leading-snug text-foreground",
                    completed && "line-through text-muted-foreground",
                  )}
                >
                  {task.title}
                </p>

                {task.description ? (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {task.description}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {subject ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-foreground">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: subject.color }}
                        aria-hidden="true"
                      />
                      {subject.name}
                    </span>
                  ) : null}

                  <Badge variant="outline" className="text-[11px]">
                    {TASK_STATUS_LABELS[task.status]}
                  </Badge>

                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                      priority.badgeClassName,
                    )}
                  >
                    <span
                      className={cn("size-1.5 rounded-full", priority.dotClassName)}
                      aria-hidden="true"
                    />
                    {priority.label}
                  </span>

                  {due ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        due.isOverdue
                          ? "border-destructive/35 bg-destructive/10 text-destructive"
                          : due.isToday
                            ? "border-focus-strong/30 bg-focus-soft text-focus-strong"
                            : "border-border bg-background text-muted-foreground",
                      )}
                    >
                      {due.isOverdue ? (
                        <AlertTriangle className="size-3" aria-hidden="true" />
                      ) : (
                        <CalendarDays className="size-3" aria-hidden="true" />
                      )}
                      {due.text}
                    </span>
                  ) : null}

                  {task.estimated_pomodoros > 0 ? (
                    <span className="font-timer inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Timer className="size-3" aria-hidden="true" />
                      {task.estimated_pomodoros} pom.
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-1.5 pl-8 sm:pl-0">
              <Button asChild variant="focus" size="sm">
                <Link
                  href={`/foco?tarefa=${task.id}&materia=${task.subject_id}`}
                >
                  <Play className="size-3.5 fill-current" aria-hidden="true" />
                  Estudar agora
                </Link>
              </Button>
              <TaskActionsMenu
                task={task}
                onEdit={onEdit}
                onMove={onMove}
                onDelete={onDelete}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
