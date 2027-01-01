"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { Task, TaskStatus } from "@/types/database";
import { computeKanbanMove, type TaskPositionUpdate } from "../domain/task-rules";
import type { TaskFormInput } from "../schemas";
import {
  applyTaskPositionUpdates,
  createTask,
  listTasks,
  restoreTask,
  softDeleteTask,
  updateTask,
} from "../services/tasks-service";

const EMPTY_TASKS: Task[] = [];

export function useTasks() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const tasksQuery = useQuery({
    queryKey: queryKeys.tasks.all,
    queryFn: () => listTasks(createClient()),
    enabled: configured,
  });

  const subjectsQuery = useQuery({
    queryKey: queryKeys.subjects.all,
    queryFn: () => listSubjects(createClient()),
    enabled: configured,
  });

  const tasks = tasksQuery.data ?? EMPTY_TASKS;
  const subjects = React.useMemo(
    () => sortSubjects(subjectsQuery.data ?? []),
    [subjectsQuery.data],
  );

  const loading = configured && (tasksQuery.isPending || subjectsQuery.isPending);
  const rawError = tasksQuery.error ?? subjectsQuery.error;
  const error = !configured
    ? "Configure o Supabase no arquivo .env.local para gerenciar suas tarefas."
    : rawError
      ? formatSupabaseError(
          rawError,
          "Não foi possível carregar suas tarefas. Tente novamente.",
        )
      : null;

  const refetch = React.useCallback(async () => {
    if (!configured) {
      return;
    }
    await Promise.all([tasksQuery.refetch(), subjectsQuery.refetch()]);
  }, [configured, tasksQuery, subjectsQuery]);

  const createMutation = useMutation({
    mutationFn: async (input: TaskFormInput) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Você precisa estar conectado para criar tarefas.");
      }

      const currentTasks =
        queryClient.getQueryData<Task[]>(queryKeys.tasks.all) ?? [];
      const nextPosition = currentTasks.filter(
        (item) => item.status === input.status,
      ).length;
      return createTask(supabase, user.id, input, nextPosition);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Task[]>(queryKeys.tasks.all, (prev = []) => [
        ...prev,
        created,
      ]);
      toast.success("Tarefa criada.");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ existing, input }: { existing: Task; input: TaskFormInput }) =>
      updateTask(createClient(), existing, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<Task[]>(queryKeys.tasks.all, (prev = []) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success("Tarefa atualizada.");
    },
  });

  const moveMutation = useMutation({
    mutationFn: async (variables: {
      nextTasks: Task[];
      updates: TaskPositionUpdate[];
    }) => {
      await applyTaskPositionUpdates(createClient(), variables.updates);
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.all });
      const previous =
        queryClient.getQueryData<Task[]>(queryKeys.tasks.all) ?? [];
      queryClient.setQueryData<Task[]>(
        queryKeys.tasks.all,
        variables.nextTasks,
      );
      return { previous };
    },
    onError: (err, _variables, context) => {
      console.error("[tasks]", err);
      if (context?.previous) {
        queryClient.setQueryData<Task[]>(queryKeys.tasks.all, context.previous);
      }
      toast.error(
        formatSupabaseError(
          err,
          "Não foi possível mover a tarefa. Tente novamente.",
        ),
      );
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (taskId: string) => restoreTask(createClient(), taskId),
    onSuccess: (restored) => {
      queryClient.setQueryData<Task[]>(queryKeys.tasks.all, (prev = []) =>
        prev.some((item) => item.id === restored.id)
          ? prev
          : [...prev, restored],
      );
      toast.success("Tarefa restaurada.");
    },
    onError: () => {
      toast.error("Não foi possível desfazer a exclusão.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (task: Task) => softDeleteTask(createClient(), task.id),
    onMutate: async (task) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.tasks.all });
      const previous =
        queryClient.getQueryData<Task[]>(queryKeys.tasks.all) ?? [];
      queryClient.setQueryData<Task[]>(queryKeys.tasks.all, (prev = []) =>
        prev.filter((item) => item.id !== task.id),
      );
      return { previous };
    },
    onSuccess: (_data, task) => {
      toast.success(`Tarefa "${task.title}" excluída.`, {
        action: {
          label: "Desfazer",
          onClick: () => {
            restoreMutation.mutate(task.id);
          },
        },
      });
    },
    onError: (err, _task, context) => {
      console.error("[tasks]", err);
      if (context?.previous) {
        queryClient.setQueryData<Task[]>(queryKeys.tasks.all, context.previous);
      }
      toast.error(
        formatSupabaseError(err, "Não foi possível excluir a tarefa."),
      );
    },
  });

  const create = React.useCallback(
    (input: TaskFormInput) => createMutation.mutateAsync(input),
    [createMutation],
  );

  const update = React.useCallback(
    (existing: Task, input: TaskFormInput) =>
      updateMutation.mutateAsync({ existing, input }),
    [updateMutation],
  );

  const moveTask = React.useCallback(
    async (
      activeId: string,
      targetStatus: TaskStatus,
      overTaskId?: string | null,
    ) => {
      const currentTasks =
        queryClient.getQueryData<Task[]>(queryKeys.tasks.all) ?? tasks;
      const { nextTasks, updates } = computeKanbanMove(
        currentTasks,
        activeId,
        targetStatus,
        overTaskId,
      );

      if (updates.length === 0) {
        return;
      }

      moveMutation.mutate({ nextTasks, updates });
    },
    [moveMutation, queryClient, tasks],
  );

  const deleteTask = React.useCallback(
    async (task: Task) => {
      deleteMutation.mutate(task);
    },
    [deleteMutation],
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
    refetch,
    create,
    update,
    moveTask,
    deleteTask,
  };
}
