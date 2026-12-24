"use client";

import Link from "next/link";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertTriangle,
  CalendarDays,
  GripVertical,
  Play,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Subject, Task, TaskStatus } from "@/types/database";
import { TASK_PRIORITY_META } from "../constants";
import { formatDueDateLabel } from "../domain/task-rules";
import { TaskActionsMenu } from "./task-actions-menu";

interface TaskKanbanCardProps {
  task: Task;
  subject?: Subject;
  onEdit: (task: Task) => void;
  onMove: (task: Task, targetStatus: TaskStatus) => void;
  onDelete: (task: Task) => void;
  isOverlay?: boolean;
}

export function TaskKanbanCard({
  task,
  subject,
  onEdit,
  onMove,
  onDelete,
  isOverlay = false,
}: TaskKanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: isOverlay,
    data: {
      type: "task",
      status: task.status,
    },
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const priority = TASK_PRIORITY_META[task.priority];
  const due = formatDueDateLabel(task.due_date, task.status);
  const completed = task.status === "completed";

  return (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-[0_1px_2px_rgba(30,34,48,0.04)] transition-shadow",
        due?.isOverdue
          ? "border-destructive/45 bg-destructive/[0.02]"
          : "border-border",
        isDragging && "opacity-40",
        isOverlay && "rotate-1 shadow-xl ring-2 ring-focus-strong/30",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            aria-label={`Arrastar ${task.title}`}
            className="hidden cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-surface-subtle hover:text-foreground active:cursor-grabbing sm:inline-flex"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </button>

          {subject ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-foreground">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: subject.color }}
                aria-hidden="true"
              />
              <span className="truncate">{subject.name}</span>
            </span>
          ) : null}
        </div>

        <TaskActionsMenu
          task={task}
          onEdit={onEdit}
          onMove={onMove}
          onDelete={onDelete}
        />
      </div>

      <div className="space-y-1">
        <h4
          className={cn(
            "text-sm font-medium leading-snug text-foreground",
            completed && "line-through text-muted-foreground",
          )}
        >
          {task.title}
        </h4>
        {task.description ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {task.description}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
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
            {task.estimated_pomodoros}
          </span>
        ) : null}
      </div>

      <div className="pt-1">
        <Button asChild variant="secondary" size="sm" className="w-full justify-center">
          <Link href={`/foco?tarefa=${task.id}&materia=${task.subject_id}`}>
            <Play className="size-3.5 fill-current text-focus-strong" aria-hidden="true" />
            Estudar agora
          </Link>
        </Button>
      </div>
    </article>
  );
}
