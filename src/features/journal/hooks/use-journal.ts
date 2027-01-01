"use client";

import * as React from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { getBrowserTimeZone } from "@/features/dashboard/services/dashboard-service";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { StudySession, Task } from "@/types/database";
import type { JournalFilters } from "../domain/journal-rules";
import type { JournalSessionInput } from "../schemas";
import {
  createManualSession,
  JOURNAL_PAGE_SIZE,
  listJournalSessionsPage,
  restoreStudySession,
  softDeleteStudySession,
  updateStudySession,
  type JournalSessionsPage,
} from "../services/journal-service";

const EMPTY_TASKS: Task[] = [];
const DEFAULT_FILTERS: JournalFilters = {
  subjectId: "all",
  period: "all",
  rating: "all",
  query: "",
};

function subscribeNoop(): () => void {
  return () => {};
}

export function useJournal(filters: JournalFilters = DEFAULT_FILTERS) {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const timeZone = React.useSyncExternalStore(
    subscribeNoop,
    getBrowserTimeZone,
    () => "UTC",
  );

  const normalizedFilters = React.useMemo<JournalFilters>(
    () => ({
      subjectId: filters.subjectId,
      period: filters.period,
      rating: filters.rating,
      query: filters.query.trim(),
    }),
    [filters.subjectId, filters.period, filters.rating, filters.query],
  );

  const listQueryKey = queryKeys.journal.list(normalizedFilters, timeZone);

  const sessionsQuery = useInfiniteQuery({
    queryKey: listQueryKey,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      listJournalSessionsPage(createClient(), {
        filters: normalizedFilters,
        timeZone,
        limit: JOURNAL_PAGE_SIZE,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage) => lastPage.nextOffset,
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

  const sessions = React.useMemo(() => {
    const pages = sessionsQuery.data?.pages ?? [];
    const seen = new Set<string>();
    const items: StudySession[] = [];
    for (const page of pages) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          items.push(item);
        }
      }
    }
    return items;
  }, [sessionsQuery.data]);

  const totalCount = sessionsQuery.data?.pages[0]?.totalCount ?? 0;
  const totalSeconds = sessionsQuery.data?.pages[0]?.totalSeconds ?? 0;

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

  const invalidateSessionCaches = React.useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.journal.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.studySessions.all }),
    ]);
  }, [queryClient]);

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

  const fetchNextPage = React.useCallback(async () => {
    if (sessionsQuery.hasNextPage && !sessionsQuery.isFetchingNextPage) {
      await sessionsQuery.fetchNextPage();
    }
  }, [sessionsQuery]);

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
    onSuccess: async () => {
      await invalidateSessionCaches();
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
    onSuccess: async () => {
      await invalidateSessionCaches();
      toast.success("Sessão atualizada.");
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (sessionId: string) =>
      restoreStudySession(createClient(), sessionId),
    onSuccess: async () => {
      await invalidateSessionCaches();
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
      await queryClient.cancelQueries({ queryKey: queryKeys.journal.all });
      const previous =
        queryClient.getQueryData<InfiniteData<JournalSessionsPage, number>>(
          listQueryKey,
        );

      if (previous) {
        queryClient.setQueryData<InfiniteData<JournalSessionsPage, number>>(
          listQueryKey,
          {
            ...previous,
            pages: previous.pages.map((page) => ({
              ...page,
              items: page.items.filter((item) => item.id !== session.id),
              totalCount: Math.max(0, page.totalCount - 1),
              totalSeconds: Math.max(
                0,
                page.totalSeconds - session.duration_seconds,
              ),
            })),
          },
        );
      }

      return { previous };
    },
    onSuccess: async (_data, session) => {
      await invalidateSessionCaches();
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
        queryClient.setQueryData<InfiniteData<JournalSessionsPage, number>>(
          listQueryKey,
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
    totalCount,
    totalSeconds,
    hasNextPage: Boolean(sessionsQuery.hasNextPage),
    isFetchingNextPage: sessionsQuery.isFetchingNextPage,
    isFetching: sessionsQuery.isFetching,
    fetchNextPage,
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
