"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { StudySession, Task } from "@/types/database";
import type { JournalSessionInput } from "../schemas";
import {
  createManualSession,
  listStudySessions,
  restoreStudySession,
  softDeleteStudySession,
  updateStudySession,
} from "../services/journal-service";

const EMPTY_TASKS: Task[] = [];

function sortSessionsDesc(sessions: readonly StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) =>
    b.started_at.localeCompare(a.started_at),
  );
}

export function useJournal() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const sessionsQuery = useQuery({
    queryKey: queryKeys.studySessions.all,
    queryFn: () => listStudySessions(createClient()),
    enabled: configured,
  });

  const subjectsQuery = useQuery({
    queryKey: queryKeys.subjects.all,
    queryFn: () => listSubjects(createClient()),
    enabled: configured,
  });

  const tasksQuery = useQuery({
    queryKey: queryKeys.tasks.all,
    queryFn: () => listTasks(createClient()),
    enabled: configured,
  });

  const sessions = React.useMemo(
    () => sortSessionsDesc(sessionsQuery.data ?? []),
    [sessionsQuery.data],
  );
  const subjects = React.useMemo(
    () => sortSubjects(subjectsQuery.data ?? []),
    [subjectsQuery.data],
  );
  const tasks = tasksQuery.data ?? EMPTY_TASKS;

  const loading =
    configured &&
    (sessionsQuery.isPending ||
      subjectsQuery.isPending ||
      tasksQuery.isPending);
  const rawError =
    sessionsQuery.error ?? subjectsQuery.error ?? tasksQuery.error;
  const error = !configured
    ? "Configure o Supabase no arquivo .env.local para visualizar seu diário."
    : rawError
      ? formatSupabaseError(
          rawError,
          "Não foi possível carregar seu diário. Tente novamente.",
        )
      : null;

  const refetch = React.useCallback(async () => {
    if (!configured) {
      return;
    }
    await Promise.all([
      sessionsQuery.refetch(),
      subjectsQuery.refetch(),
      tasksQuery.refetch(),
    ]);
  }, [configured, sessionsQuery, subjectsQuery, tasksQuery]);

  const createManualMutation = useMutation({
    mutationFn: async (input: JournalSessionInput) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error(
          "Você precisa estar conectado para registrar uma sessão.",
        );
      }

      return createManualSession(supabase, user.id, input);
    },
    onSuccess: (created) => {
      queryClient.setQueryData<StudySession[]>(
        queryKeys.studySessions.all,
        (prev = []) => sortSessionsDesc([created, ...prev]),
      );
      toast.success("Sessão registrada no diário!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      sessionId,
      input,
    }: {
      sessionId: string;
      input: JournalSessionInput;
    }) => updateStudySession(createClient(), sessionId, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<StudySession[]>(
        queryKeys.studySessions.all,
        (prev = []) =>
          sortSessionsDesc(
            prev.map((item) => (item.id === updated.id ? updated : item)),
          ),
      );
      toast.success("Sessão atualizada.");
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (sessionId: string) =>
      restoreStudySession(createClient(), sessionId),
    onSuccess: (restored) => {
      queryClient.setQueryData<StudySession[]>(
        queryKeys.studySessions.all,
        (prev = []) =>
          sortSessionsDesc(
            prev.some((item) => item.id === restored.id)
              ? prev
              : [restored, ...prev],
          ),
      );
      toast.success("Sessão restaurada.");
    },
    onError: (err) => {
      console.error("[journal]", err);
      toast.error(
        formatSupabaseError(err, "Não foi possível desfazer a exclusão."),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (session: StudySession) =>
      softDeleteStudySession(createClient(), session.id),
    onMutate: async (session) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.studySessions.all,
      });
      const previous =
        queryClient.getQueryData<StudySession[]>(queryKeys.studySessions.all) ??
        [];
      queryClient.setQueryData<StudySession[]>(
        queryKeys.studySessions.all,
        (prev = []) => prev.filter((item) => item.id !== session.id),
      );
      return { previous };
    },
    onSuccess: (_data, session) => {
      toast.success("Sessão excluída do diário.", {
        action: {
          label: "Desfazer",
          onClick: () => {
            restoreMutation.mutate(session.id);
          },
        },
      });
    },
    onError: (err, _session, context) => {
      console.error("[journal]", err);
      if (context?.previous) {
        queryClient.setQueryData<StudySession[]>(
          queryKeys.studySessions.all,
          context.previous,
        );
      }
      toast.error(
        formatSupabaseError(err, "Não foi possível excluir a sessão."),
      );
    },
  });

  const createManual = React.useCallback(
    (input: JournalSessionInput) => createManualMutation.mutateAsync(input),
    [createManualMutation],
  );

  const update = React.useCallback(
    (sessionId: string, input: JournalSessionInput) =>
      updateMutation.mutateAsync({ sessionId, input }),
    [updateMutation],
  );

  const deleteSession = React.useCallback(
    async (session: StudySession) => {
      deleteMutation.mutate(session);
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

  const taskMap = React.useMemo(
    () => new Map(tasks.map((item) => [item.id, item])),
    [tasks],
  );

  return {
    sessions,
    subjects,
    activeSubjects,
    tasks,
    subjectMap,
    taskMap,
    loading,
    error,
    refetch,
    createManual,
    update,
    deleteSession,
  };
}
