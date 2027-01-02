"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { formatSupabaseError } from "@/lib/supabase/errors";
import type { SavedReflectionTarget } from "../context/timer-context";
import { syncIdleDurationWithConfig } from "../domain/timer-engine";
import {
  DEFAULT_TIMER_CONFIG,
  type CompletedFocusRecord,
  type TimerConfig,
} from "../domain/types";
import {
  flushPendingFocusSessions,
  persistFocusSessionWithOfflineQueue,
  registerOnlineFlushListener,
} from "../services/offline-session-sync";
import {
  getUserTimerSettings,
  recordFocusSession,
  updateSessionReflection,
  updateUserTimerSettings,
  type SessionReflectionInput,
} from "../services/timer-service";
import { commitTimerState } from "../store/timer-store";

export function useTimerPersistence(configured: boolean) {
  const queryClient = useQueryClient();
  const [config, setConfig] = React.useState<TimerConfig>(DEFAULT_TIMER_CONFIG);
  const [pendingReflection, setPendingReflection] =
    React.useState<SavedReflectionTarget | null>(null);

  const configRef = React.useRef<TimerConfig>(config);
  const flushingRef = React.useRef(false);

  React.useEffect(() => {
    configRef.current = config;
  }, [config]);

  const invalidateSessionQueries = React.useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.studySessions.all,
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.dashboard.all,
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.journal.all,
    });
  }, [queryClient]);

  const persistCompletedRecord = React.useCallback(
    async (record: CompletedFocusRecord, openReflectionDialog: boolean) => {
      if (!configured) {
        toast.info(
          "Sessão concluída localmente (configure o Supabase para salvar).",
        );
        return;
      }

      try {
        const supabase = createClient();
        const result = await persistFocusSessionWithOfflineQueue({
          supabase,
          record,
          recordSession: recordFocusSession,
        });

        if (result.status === "saved") {
          invalidateSessionQueries();
          toast.success("Sessão de foco salva no seu diário!");
          if (openReflectionDialog) {
            setPendingReflection({
              sessionId: result.saved.id,
              durationSeconds: result.saved.duration_seconds,
              subjectId: result.saved.subject_id,
              taskId: result.saved.task_id,
            });
          }
          return;
        }

        if (result.status === "queued-offline") {
          toast.info(result.message);
          return;
        }

        if (result.status === "no-session") {
          toast.error(result.message);
          return;
        }

        console.error("[timer] Failed to save study session:", result.error);
        toast.error(
          formatSupabaseError(
            result.error,
            "Não foi possível salvar agora — a sessão ficou guardada neste dispositivo para reenvio automático.",
          ),
        );
      } catch (err) {
        console.error("[timer] Unexpected error saving study session:", err);
        toast.error(
          formatSupabaseError(
            err,
            "Não foi possível salvar agora — tente novamente.",
          ),
        );
      }
    },
    [configured, invalidateSessionQueries],
  );

  const flushPendingSessions = React.useCallback(async () => {
    if (!configured || flushingRef.current) {
      return;
    }

    flushingRef.current = true;
    try {
      const supabase = createClient();
      const { flushedCount } = await flushPendingFocusSessions({
        supabase,
        recordSession: recordFocusSession,
      });

      if (flushedCount > 0) {
        invalidateSessionQueries();
        toast.success(
          flushedCount === 1
            ? "1 sessão offline foi sincronizada com seu diário!"
            : `${flushedCount} sessões offline foram sincronizadas com seu diário!`,
        );
      }
    } finally {
      flushingRef.current = false;
    }
  }, [configured, invalidateSessionQueries]);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    return registerOnlineFlushListener(() => {
      void flushPendingSessions();
    });
  }, [configured, flushPendingSessions]);

  React.useEffect(() => {
    if (!configured) {
      return;
    }

    let active = true;
    const supabase = createClient();

    supabase.auth
      .getUser()
      .then(async ({ data: { user } }) => {
        if (!active || !user) return;
        const loadedConfig = await getUserTimerSettings(supabase, user.id);
        if (!active) return;
        setConfig(loadedConfig);
        configRef.current = loadedConfig;
        commitTimerState((current) =>
          syncIdleDurationWithConfig(current, loadedConfig),
        );
        await flushPendingSessions();
      })
      .catch(() => {
        // Usa valores padrão caso falhe a leitura inicial
      });

    return () => {
      active = false;
    };
  }, [configured, flushPendingSessions]);

  const updateConfig = React.useCallback(
    async (nextConfig: TimerConfig) => {
      setConfig(nextConfig);
      configRef.current = nextConfig;
      commitTimerState((prev) => syncIdleDurationWithConfig(prev, nextConfig));

      if (!configured) {
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return;
      }

      const saved = await updateUserTimerSettings(supabase, user.id, nextConfig);
      setConfig(saved);
      configRef.current = saved;
      commitTimerState((prev) => syncIdleDurationWithConfig(prev, saved));
      void queryClient.invalidateQueries({
        queryKey: queryKeys.userSettings.all,
      });
    },
    [configured, queryClient],
  );

  const saveReflection = React.useCallback(
    async (sessionId: string, input: SessionReflectionInput) => {
      const supabase = createClient();
      await updateSessionReflection(supabase, sessionId, input);
      setPendingReflection(null);
      invalidateSessionQueries();
      toast.success("Anotações salvas no diário!");
    },
    [invalidateSessionQueries],
  );

  const clearPendingReflection = React.useCallback(() => {
    setPendingReflection(null);
  }, []);

  return {
    config,
    configRef,
    pendingReflection,
    clearPendingReflection,
    persistCompletedRecord,
    updateConfig,
    saveReflection,
  };
}
