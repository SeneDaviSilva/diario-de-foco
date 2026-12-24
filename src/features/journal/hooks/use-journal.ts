"use client";

import * as React from "react";
import { toast } from "sonner";
import { sortSubjects } from "@/features/subjects/domain/subject-helpers";
import { listSubjects } from "@/features/subjects/services/subjects-service";
import { listTasks } from "@/features/tasks/services/tasks-service";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { StudySession, Subject, Task } from "@/types/database";
import type { JournalSessionInput } from "../schemas";
import {
  createManualSession,
  listStudySessions,
  restoreStudySession,
  softDeleteStudySession,
  updateStudySession,
} from "../services/journal-service";

function sortSessionsDesc(sessions: readonly StudySession[]): StudySession[] {
  return [...sessions].sort((a, b) =>
    b.started_at.localeCompare(a.started_at),
  );
}

export function useJournal() {
  const configured = isSupabaseConfigured();
  const [sessions, setSessions] = React.useState<StudySession[]>([]);
  const [subjects, setSubjects] = React.useState<Subject[]>([]);
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [loading, setLoading] = React.useState<boolean>(configured);
  const [error, setError] = React.useState<string | null>(
    configured
      ? null
      : "Configure o Supabase no arquivo .env.local para visualizar seu diário.",
  );

  const loadAll = React.useCallback(async () => {
    if (!configured) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [sessionsData, subjectsData, tasksData] = await Promise.all([
        listStudySessions(supabase),
        listSubjects(supabase),
        listTasks(supabase),
      ]);
      setSessions(sortSessionsDesc(sessionsData));
      setSubjects(sortSubjects(subjectsData));
      setTasks(tasksData);
    } catch (err) {
      console.error("[journal]", err);
      setError(
        formatSupabaseError(
          err,
          "Não foi possível carregar seu diário. Tente novamente.",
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

    Promise.all([
      listStudySessions(supabase),
      listSubjects(supabase),
      listTasks(supabase),
    ])
      .then(([sessionsData, subjectsData, tasksData]) => {
        if (!active) return;
        setSessions(sortSessionsDesc(sessionsData));
        setSubjects(sortSubjects(subjectsData));
        setTasks(tasksData);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        console.error("[journal]", err);
        setError(
          formatSupabaseError(
            err,
            "Não foi possível carregar seu diário. Tente novamente.",
          ),
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [configured]);

  const createManual = React.useCallback(async (input: JournalSessionInput) => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      throw new Error("Você precisa estar conectado para registrar uma sessão.");
    }

    const created = await createManualSession(supabase, user.id, input);
    setError(null);
    setSessions((prev) => sortSessionsDesc([created, ...prev]));
    toast.success("Sessão registrada no diário!");
    return created;
  }, []);

  const update = React.useCallback(
    async (sessionId: string, input: JournalSessionInput) => {
      const supabase = createClient();
      const updated = await updateStudySession(supabase, sessionId, input);
      setSessions((prev) =>
        sortSessionsDesc(
          prev.map((item) => (item.id === sessionId ? updated : item)),
        ),
      );
      toast.success("Sessão atualizada.");
      return updated;
    },
    [],
  );

  const deleteSession = React.useCallback(
    async (session: StudySession) => {
      const previous = sessions;
      setSessions((prev) => prev.filter((item) => item.id !== session.id));

      try {
        const supabase = createClient();
        await softDeleteStudySession(supabase, session.id);

        toast.success("Sessão excluída do diário.", {
          action: {
            label: "Desfazer",
            onClick: () => {
              void restoreStudySession(supabase, session.id)
                .then((restored) => {
                  setSessions((prev) => sortSessionsDesc([restored, ...prev]));
                  toast.success("Sessão restaurada.");
                })
                .catch((err) => {
                  console.error("[journal]", err);
                  toast.error(
                    formatSupabaseError(
                      err,
                      "Não foi possível desfazer a exclusão.",
                    ),
                  );
                });
            },
          },
        });
      } catch (err) {
        console.error("[journal]", err);
        setSessions(previous);
        toast.error(
          formatSupabaseError(err, "Não foi possível excluir a sessão."),
        );
      }
    },
    [sessions],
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
    refetch: loadAll,
    createManual,
    update,
    deleteSession,
  };
}
