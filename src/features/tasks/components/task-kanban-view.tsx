"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Subject, Task, TaskStatus } from "@/types/database";
import { TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "../constants";
import { groupTasksByStatus } from "../domain/task-rules";
import { TaskKanbanCard } from "./task-kanban-card";

interface TaskKanbanViewProps {
  tasks: Task[];
  subjectMap: Map<string, Subject>;
  onCreateInStatus: (status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onMove: (
    activeId: string,
    targetStatus: TaskStatus,
    overTaskId?: string | null,
  ) => void;
  onDelete: (task: Task) => void;
}

const COLUMN_ACCENT: Record<TaskStatus, string> = {
  pending: "bg-muted-foreground",
  in_progress: "bg-focus-strong",
  completed: "bg-break-strong",
};

interface KanbanColumnProps {
  status: TaskStatus;
  tasks: Task[];
  subjectMap: Map<string, Subject>;
  onCreateInStatus: (status: TaskStatus) => void;
  onEdit: (task: Task) => void;
  onMove: (task: Task, targetStatus: TaskStatus) => void;
  onDelete: (task: Task) => void;
}

function KanbanColumn({
  status,
  tasks,
  subjectMap,
  onCreateInStatus,
  onEdit,
  onMove,
  onDelete,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${status}`,
    data: { type: "column", status },
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={`Coluna ${TASK_STATUS_LABELS[status]}`}
      className={cn(
        "flex min-h-[220px] flex-col rounded-2xl border bg-surface-subtle/60 p-3 transition-colors",
        isOver
          ? "border-focus-strong/50 bg-focus-soft/30"
          : "border-border",
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span
            className={cn("size-2.5 rounded-full", COLUMN_ACCENT[status])}
            aria-hidden="true"
          />
          <h3 className="font-heading text-sm font-semibold text-foreground">
            {TASK_STATUS_LABELS[status]}
          </h3>
          <span className="font-timer rounded-full bg-card px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {tasks.length}
          </span>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onCreateInStatus(status)}
          aria-label={`Adicionar tarefa em ${TASK_STATUS_LABELS[status]}`}
          title={`Adicionar em ${TASK_STATUS_LABELS[status]}`}
        >
          <Plus className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <SortableContext
        items={tasks.map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex flex-1 flex-col gap-2.5">
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/80 px-3 py-6 text-center text-xs text-muted-foreground">
              Arraste uma tarefa para cá ou use o menu de mover no celular.
            </div>
          ) : (
            tasks.map((task) => (
              <TaskKanbanCard
                key={task.id}
                task={task}
                subject={subjectMap.get(task.subject_id)}
                onEdit={onEdit}
                onMove={onMove}
                onDelete={onDelete}
              />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}

export function TaskKanbanView({
  tasks,
  subjectMap,
  onCreateInStatus,
  onEdit,
  onMove,
  onDelete,
}: TaskKanbanViewProps) {
  const [activeTaskId, setActiveTaskId] = React.useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const grouped = React.useMemo(() => groupTasksByStatus(tasks), [tasks]);
  const activeTask = React.useMemo(
    () => tasks.find((task) => task.id === activeTaskId) ?? null,
    [tasks, activeTaskId],
  );

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTaskId(null);

    if (!over) {
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    if (activeId === overId) {
      return;
    }

    if (overId.startsWith("column-")) {
      const targetStatus = overId.replace("column-", "") as TaskStatus;
      onMove(activeId, targetStatus, null);
      return;
    }

    const overTask = tasks.find((item) => item.id === overId);
    if (!overTask) {
      return;
    }

    onMove(activeId, overTask.status, overTask.id);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveTaskId(null)}
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {TASK_STATUS_ORDER.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            tasks={grouped[status]}
            subjectMap={subjectMap}
            onCreateInStatus={onCreateInStatus}
            onEdit={onEdit}
            onMove={(task, targetStatus) => onMove(task.id, targetStatus, null)}
            onDelete={onDelete}
          />
        ))}
      </div>

      <DragOverlay>
        {activeTask ? (
          <TaskKanbanCard
            task={activeTask}
            subject={subjectMap.get(activeTask.subject_id)}
            onEdit={() => undefined}
            onMove={() => undefined}
            onDelete={() => undefined}
            isOverlay
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
