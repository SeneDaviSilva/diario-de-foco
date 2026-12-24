"use client";

import * as React from "react";
import { listStudySessions } from "@/features/journal/services/journal-service";
import { getFullUserSettings } from "@/features/settings/services/settings-service";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { StudySession, Subject, Task } from "@/types/database";

const DEFAULT_DAILY_GOAL_MINUTES = 120;

export function useDashboard() {
  const configured = isSupabaseConfigured();
  const [sessions, setSessions] = React.useState<StudySession[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [dailyGoalMinutes, setDailyGoalMinutes] = React.useState<number>(
    DEFAULT_DAILY_GOAL_MINUTES,
  );
  // Capturado apenas após o retorno assíncrono no cliente (compatível com cacheComponents)
  const [referenceDate, setReferenceDate] = React.useState<Date | null>(null);
  const [loading, setLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(
    configured
      ? null
      : "Configure o Supabase no arquivo .env.local para visualizar seu dashboard.",
  );

  const loadAll = React.useCallback(async () => {
    if (!configured) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const [sessionsData, subjectsData, tasksData, settingsData] =
        await Promise.all([
          listStudySessions(supabase),
          listSubjects(supabase),
          listTasks(supabase),
          user ? getFullUserSettings(supabase, user.id) : Promise.resolve(null),
        ]);

      setSessions(sessionsData);
      setSubjects(sortSubjects(subjectsData));
      setTasks(tasksData);
      setDailyGoalMinutes(
        settingsData?.daily_goal_minutes ?? DEFAULT_DAILY_GOAL_MINUTES,
      );
      setReferenceDate(new Date());
    } catch (err) {
      console.error("[dashboard]", err);
      setError(
        formatSupabaseError(
          err,
          "Não foi possível carregar os dados do dashboard. Tente novamente.",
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

    supabase.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        const [sessionsData, subjectsData, tasksData, settingsData] =
          await Promise.all([
            listStudySessions(supabase),
            listSubjects(supabase),
            listTasks(supabase),
            user ? getFullUserSettings(supabase, user.id) : Promise.resolve(null),
          ]);
        if (!active) return;
        setSessions(sessionsData);
        setSubjects(sortSubjects(subjectsData));
        setTasks(tasksData);
        setDailyGoalMinutes(
          settingsData?.daily_goal_minutes ?? DEFAULT_DAILY_GOAL_MINUTES,
        );
        setReferenceDate(new Date());
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[dashboard]", err);
        setError(
          formatSupabaseError(
            err,
            "Não foi possível carregar os dados do dashboard. Tente novamente.",
          ),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  return {
    sessions,
    subjects,
    tasks,
    dailyGoalMinutes,
    referenceDate,
    loading,
    error,
    refetch: loadAll,
  };
}
