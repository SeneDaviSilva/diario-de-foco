"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { listStudySessions } from "@/features/journal/services/journal-service";
import { getFullUserSettings } from "@/features/settings/services/settings-service";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { StudySession, Task } from "@/types/database";

const DEFAULT_DAILY_GOAL_MINUTES = 120;
const EMPTY_SESSIONS: StudySession[] = [];
const EMPTY_TASKS: Task[] = [];

export function useDashboard() {
  const configured = isSupabaseConfigured();
  // Capturado apenas no cliente após montagem (compatível com cacheComponents)
  const [referenceDate, setReferenceDate] = React.useState<Date | null>(null);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      setReferenceDate(new Date());
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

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

  const settingsQuery = useQuery({
    queryKey: queryKeys.userSettings.all,
    queryFn: async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return null;
      }
      return getFullUserSettings(supabase, user.id);
    },
    enabled: configured,
  });

  const sessions = sessionsQuery.data ?? EMPTY_SESSIONS;
  const subjects = React.useMemo(
    () => sortSubjects(subjectsQuery.data ?? []),
    [subjectsQuery.data],
  );
  const tasks = tasksQuery.data ?? EMPTY_TASKS;
  const dailyGoalMinutes =
    settingsQuery.data?.daily_goal_minutes ?? DEFAULT_DAILY_GOAL_MINUTES;

  const loading =
    configured &&
    (sessionsQuery.isPending ||
      subjectsQuery.isPending ||
      tasksQuery.isPending ||
      settingsQuery.isPending);
  const rawError =
    sessionsQuery.error ??
    subjectsQuery.error ??
    tasksQuery.error ??
    settingsQuery.error;
  const error = !configured
    ? "Configure o Supabase no arquivo .env.local para visualizar seu dashboard."
    : rawError
      ? formatSupabaseError(
          rawError,
          "Não foi possível carregar os dados do dashboard. Tente novamente.",
        )
      : null;

  const refetch = React.useCallback(async () => {
    if (!configured) {
      return;
    }
    setReferenceDate(new Date());
    await Promise.all([
      sessionsQuery.refetch(),
      subjectsQuery.refetch(),
      tasksQuery.refetch(),
      settingsQuery.refetch(),
    ]);
  }, [configured, sessionsQuery, subjectsQuery, tasksQuery, settingsQuery]);

  return {
    sessions,
    subjects,
    tasks,
    dailyGoalMinutes,
    referenceDate,
    loading,
    error,
    refetch,
  };
}
