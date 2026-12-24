"use client";

import * as React from "react";
import { toast } from "sonner";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Subject, Task, TaskStatus } from "@/types/database";
import { computeKanbanMove } from "../domain/task-rules";
import type { TaskFormInput } from "../schemas";
import {
  applyTaskPositionUpdates,
  createTask,
  listTasks,
  restoreTask,
  softDeleteTask,
  updateTask,
} from "../services/tasks-service";

export function useTasks() {
  const configured = isSupabaseConfigured();
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [loading, setLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(
    configured
      ? null
      : "Configure o Supabase no arquivo .env.local para gerenciar suas tarefas.",
  );

  const loadAll = React.useCallback(async () => {
    if (!configured) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [tasksData, subjectsData] = await Promise.all([
        listTasks(supabase),
        listSubjects(supabase),
      ]);
      setTasks(tasksData);
      setSubjects(sortSubjects(subjectsData));
    } catch (err) {
      console.error("[tasks]", err);
      setError(
        formatSupabaseError(
          err,
          "Não foi possível carregar suas tarefas. Tente novamente.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [configured]);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    Promise.all([listTasks(supabase), listSubjects(supabase)])
      .then(([tasksData, subjectsData]) => {
        if (!active) return;
        setTasks(tasksData);
        setSubjects(sortSubjects(subjectsData));
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[tasks]", err);
        setError(
          formatSupabaseError(
            err,
            "Não foi possível carregar suas tarefas. Tente novamente.",
          ),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  const create = React.useCallback(
    async (input: TaskFormInput) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Você precisa estar conectado para criar tarefas.");
      }

      const nextPosition = tasks.filter(
        (item) => item.status === input.status,
      ).length;
      const created = await createTask(supabase, user.id, input, nextPosition);
      setError(null);
      setTasks((prev) => [...prev, created]);
      toast.success("Tarefa criada.");
      return created;
    },
    [tasks],
  );

  const update = React.useCallback(async (existing: Task, input: TaskFormInput) => {
    const supabase = createClient();
    const updated = await updateTask(supabase, existing, input);
    setTasks((prev) =>
      prev.map((item) => (item.id === existing.id ? updated : item)),
    );
    toast.success("Tarefa atualizada.");
    return updated;
  }, []);

  const moveTask = React.useCallback(
    async (
      activeId: string,
      targetStatus: TaskStatus,
      overTaskId?: string | null,
    ) => {
      const previous = tasks;
      const { nextTasks, updates } = computeKanbanMove(
        tasks,
        activeId,
        targetStatus,
        overTaskId,
      );

      if (updates.length === 0) {
        return;
      }

      setTasks(nextTasks);

      try {
        const supabase = createClient();
        await applyTaskPositionUpdates(supabase, updates);
      } catch (err) {
        console.error("[tasks]", err);
        setTasks(previous);
        toast.error(
          formatSupabaseError(
            err,
            "Não foi possível mover a tarefa. Tente novamente.",
          ),
        );
      }
    },
    [tasks],
  );

  const deleteTask = React.useCallback(
    async (task: Task) => {
      const previous = tasks;
      setTasks((prev) => prev.filter((item) => item.id !== task.id));

      try {
        const supabase = createClient();
        await softDeleteTask(supabase, task.id);

        toast.success(`Tarefa "${task.title}" excluída.`, {
          action: {
            label: "Desfazer",
            onClick: () => {
              void restoreTask(supabase, task.id)
                .then((restored) => {
                  setTasks((prev) => [...prev, restored]);
                  toast.success("Tarefa restaurada.");
                })
                .catch(() => {
                  toast.error("Não foi possível desfazer a exclusão.");
                });
            },
          },
        });
      } catch (err) {
        console.error("[tasks]", err);
        setTasks(previous);
        toast.error(
          formatSupabaseError(err, "Não foi possível excluir a tarefa."),
        );
      }
    },
    [tasks],
  );

  const activeSubjects = React.useMemo(
    () => subjects.filter((item) => !item.archived),
    [subjects],
  );

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((item) => [item.id, item])),
    [subjects],
  );

  return {
    tasks,
    subjects,
    activeSubjects,
    subjectMap,
    loading,
    error,
    refetch: loadAll,
    create,
    update,
    moveTask,
    deleteTask,
  };
}
