"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  CheckSquare,
  Columns3,
  List,
  Plus,
  RefreshCw,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { Task, TaskStatus } from "@/types/database";
import {
  filterTasks,
  isTaskOverdue,
  type TaskFilters,
} from "../domain/task-rules";
import { useTasks } from "../hooks/use-tasks";
import { TaskFiltersBar } from "./task-filters-bar";
import { TaskFormDialog } from "./task-form-dialog";
import { TaskKanbanView } from "./task-kanban-view";
import { TaskListView } from "./task-list-view";

type ViewMode = "list" | "kanban";

export function TasksView() {
  const searchParams = useSearchParams();
  const initialSubjectParam = searchParams.get("materia") ?? "all";

  const {
    tasks,
    subjects,
    activeSubjects,
    subjectMap,
    loading,
    error,
    refetch,
    create,
    update,
    moveTask,
    deleteTask,
  } = useTasks();

  const [viewMode, setViewMode] = React.useState<ViewMode>("list");
  const [filters, setFilters] = React.useState<TaskFilters>({
    subjectId: initialSubjectParam,
    status: "all",
    dueFilter: "all",
    query: "",
  });

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [defaultStatus, setDefaultStatus] = React.useState<TaskStatus>("pending");

  const overdueCount = React.useMemo(
    () => tasks.filter((task) => isTaskOverdue(task)).length,
    [tasks],
  );

  const filteredTasks = React.useMemo(
    () => filterTasks(tasks, filters),
    [tasks, filters],
  );

  const canCreateTask = activeSubjects.length > 0;

  const openCreate = (status: TaskStatus = "pending") => {
    setEditingTask(null);
    setDefaultStatus(status);
    setDialogOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingTask(task);
    setDefaultStatus(task.status);
    setDialogOpen(true);
  };

  const resetFilters = () => {
    setFilters({
      subjectId: "all",
      status: "all",
      dueFilter: "all",
      query: "",
    });
  };

  const formSubjects = React.useMemo(() => {
    if (!editingTask) {
      return activeSubjects;
    }
    const currentSubject = subjectMap.get(editingTask.subject_id);
    if (currentSubject && currentSubject.archived) {
      return [currentSubject, ...activeSubjects];
    }
    return activeSubjects;
  }, [activeSubjects, editingTask, subjectMap]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tarefas"
        description="Organize tópicos de estudo por matéria, prioridade e prazo — em lista ou quadro Kanban."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Modo de visualização"
              className="inline-flex rounded-xl border border-border bg-surface-subtle p-1"
            >
              <button
                type="button"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "list"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <List className="size-3.5" aria-hidden="true" />
                Lista
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "kanban"}
                onClick={() => setViewMode("kanban")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "kanban"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Columns3 className="size-3.5" aria-hidden="true" />
                Kanban
              </button>
            </div>

            <Button
              type="button"
              variant="focus"
              onClick={() => openCreate("pending")}
              disabled={!canCreateTask}
              title={
                !canCreateTask
                  ? "Crie ao menos uma matéria ativa primeiro"
                  : undefined
              }
            >
              <Plus className="size-4" aria-hidden="true" />
              Nova tarefa
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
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
      ) : !canCreateTask && tasks.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Crie uma matéria antes de adicionar tarefas"
          description="Toda tarefa pertence a uma matéria para manter seus estudos e metas semanais organizados."
          action={
            <Button asChild variant="focus">
              <Link href="/materias">Ir para matérias</Link>
            </Button>
          }
        />
      ) : (
        <>
          <TaskFiltersBar
            filters={filters}
            subjects={subjects}
            overdueCount={overdueCount}
            onChange={setFilters}
            onReset={resetFilters}
          />

          {filteredTasks.length === 0 && viewMode === "list" ? (
            tasks.length === 0 ? (
              <EmptyState
                icon={CheckSquare}
                title="Nenhuma tarefa cadastrada ainda"
                description="Adicione seu primeiro tópico de estudo para acompanhar prioridades, prazos e começar a focar com 1 clique."
                action={
                  <Button
                    type="button"
                    variant="focus"
                    onClick={() => openCreate("pending")}
                    disabled={!canCreateTask}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Nova tarefa
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={CheckSquare}
                title="Nenhuma tarefa encontrada com esses filtros"
                description="Tente ajustar a busca ou limpar os filtros ativos para ver todas as suas tarefas."
                action={
                  <Button type="button" variant="outline" onClick={resetFilters}>
                    Limpar filtros
                  </Button>
                }
              />
            )
          ) : viewMode === "list" ? (
            <TaskListView
              tasks={filteredTasks}
              subjectMap={subjectMap}
              onEdit={openEdit}
              onMove={(task, status) => void moveTask(task.id, status, null)}
              onDelete={(task) => void deleteTask(task)}
            />
          ) : (
            <TaskKanbanView
              tasks={filteredTasks}
              subjectMap={subjectMap}
              onCreateInStatus={openCreate}
              onEdit={openEdit}
              onMove={(activeId, status, overTaskId) =>
                void moveTask(activeId, status, overTaskId)
              }
              onDelete={(task) => void deleteTask(task)}
            />
          )}
        </>
      )}

      <TaskFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        task={editingTask}
        subjects={formSubjects}
        defaultSubjectId={
          filters.subjectId !== "all" ? filters.subjectId : undefined
        }
        defaultStatus={defaultStatus}
        onSubmit={async (values) => {
          if (editingTask) {
            await update(editingTask, values);
          } else {
            await create(values);
          }
        }}
      />
    </div>
  );
}
