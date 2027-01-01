"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/lib/query/query-keys";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatSupabaseError } from "@/lib/supabase/errors";
import { playTimerChime } from "../audio";
import {
  completeCurrentPhase,
  formatTabTitle,
  getDisplaySeconds,
  getProgressRatio,
  hasPomodoroCompleted,
  pauseTimer,
  setTimerTarget,
  skipPomodoroPhase,
  startTimer,
  stopCurrentSession,
  switchMode,
  syncIdleDurationWithConfig,
} from "../domain/timer-engine";
import {
  DEFAULT_TIMER_CONFIG,
  type CompletedFocusRecord,
  type PersistedTimerState,
  type TimerConfig,
  type TimerMode,
} from "../domain/types";
import { sendTimerNotification } from "../notifications";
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
import {
  commitTimerState,
  getTimerServerSnapshot,
  getTimerSnapshot,
  subscribeTimerStore,
} from "../store/timer-store";

export interface SavedReflectionTarget {
  sessionId: string;
  durationSeconds: number;
  subjectId: string;
  taskId: string | null;
}

interface TimerContextValue {
  state: PersistedTimerState;
  config: TimerConfig;
  nowMs: number;
  displaySeconds: number;
  progressRatio: number;
  isRunning: boolean;
  isPaused: boolean;
  isIdle: boolean;
  announcement: string;
  pendingReflection: SavedReflectionTarget | null;
  clearPendingReflection: () => void;
  start: (overrideTarget?: { subjectId: string | null; taskId: string | null }) => void;
  pause: () => void;
  toggleStartPause: () => void;
  stop: () => void;
  skip: () => void;
  setMode: (mode: TimerMode) => void;
  setTarget: (subjectId: string | null, taskId: string | null) => void;
  updateConfig: (nextConfig: TimerConfig) => Promise<void>;
  saveReflection: (sessionId: string, input: SessionReflectionInput) => Promise<void>;
}

const TimerContext = React.createContext<TimerContextValue | null>(null);

function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = (Math.random() * 16) | 0;
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const state = React.useSyncExternalStore(
    subscribeTimerStore,
    getTimerSnapshot,
    getTimerServerSnapshot,
  );

  const [config, setConfig] = React.useState<TimerConfig>(DEFAULT_TIMER_CONFIG);
  const [nowMs, setNowMs] = React.useState<number>(0);
  const [announcement, setAnnouncement] = React.useState<string>("");
  const [pendingReflection, setPendingReflection] =
    React.useState<SavedReflectionTarget | null>(null);

  const configRef = React.useRef<TimerConfig>(config);
  const baseTitleRef = React.useRef<string | null>(null);
  const flushingRef = React.useRef(false);

  React.useEffect(() => {
    configRef.current = config;
  }, [config]);

  const persistCompletedRecord = React.useCallback(
    async (record: CompletedFocusRecord, openReflectionDialog: boolean) => {
      if (!configured) {
        toast.info("Sessão concluída localmente (configure o Supabase para salvar).");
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
          void queryClient.invalidateQueries({
            queryKey: queryKeys.studySessions.all,
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeys.dashboard.all,
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeys.journal.all,
          });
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
    [configured, queryClient],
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
        void queryClient.invalidateQueries({
          queryKey: queryKeys.studySessions.all,
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.dashboard.all,
        });
        void queryClient.invalidateQueries({
          queryKey: queryKeys.journal.all,
        });
        toast.success(
          flushedCount === 1
            ? "1 sessão offline foi sincronizada com seu diário!"
            : `${flushedCount} sessões offline foram sincronizadas com seu diário!`,
        );
      }
    } finally {
      flushingRef.current = false;
    }
  }, [configured, queryClient]);

  // Reenvia sessões pendentes quando a conexão com a internet retornar
  React.useEffect(() => {
    if (!configured) {
      return;
    }

    return registerOnlineFlushListener(() => {
      void flushPendingSessions();
    });
  }, [configured, flushPendingSessions]);

  // Carrega user_settings e tenta reenviar sessões pendentes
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

  const reconcileTick = React.useCallback(() => {
    const currentNow = Date.now();
    setNowMs(currentNow);

    const snapshot = getTimerSnapshot();
    if (!hasPomodoroCompleted(snapshot, currentNow)) {
      return;
    }

    const activeConfig = configRef.current;
    const previousPhase = snapshot.phase;
    const { nextState, record } = completeCurrentPhase(
      snapshot,
      activeConfig,
      currentNow,
      generateSessionId,
    );
    commitTimerState(nextState);

    if (previousPhase === "focus") {
      if (activeConfig.soundEnabled) {
        playTimerChime("focus_done");
      }
      if (activeConfig.notificationsEnabled) {
        sendTimerNotification(
          "Bloco de foco concluído!",
          nextState.phase === "long_break"
            ? "Bom trabalho! Hora da pausa longa."
            : "Bom trabalho! Faça uma pausa curta.",
        );
      }
      setAnnouncement(
        nextState.phase === "long_break"
          ? "Foco concluído. Pausa longa pronta."
          : "Foco concluído. Pausa curta pronta.",
      );
      toast.success(
        nextState.phase === "long_break"
          ? "Foco concluído! Hora da pausa longa."
          : "Foco concluído! Hora da pausa curta.",
      );

      if (record) {
        void persistCompletedRecord(record, true);
      }
    } else {
      if (activeConfig.soundEnabled) {
        playTimerChime("break_done");
      }
      if (activeConfig.notificationsEnabled) {
        sendTimerNotification(
          "Pausa finalizada!",
          "Quando estiver pronto, retome seu próximo ciclo de foco.",
        );
      }
      setAnnouncement("Pausa finalizada. Pronto para focar novamente.");
      toast.info("Pausa finalizada. Pronto para focar novamente.");
    }
  }, [persistCompletedRecord]);

  // Tick baseado em timestamps + reconciliação ao voltar do segundo plano
  React.useEffect(() => {
    if (state.status !== "running") {
      return;
    }

    const immediateId = window.setTimeout(() => {
      reconcileTick();
    }, 0);

    const intervalId = window.setInterval(() => {
      reconcileTick();
    }, 250);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        reconcileTick();
      }
    };

    const handleFocus = () => {
      reconcileTick();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearTimeout(immediateId);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
    };
  }, [state.status, reconcileTick]);

  // Atualiza título da aba do navegador
  React.useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    if (state.status === "idle") {
      if (baseTitleRef.current !== null) {
        document.title = baseTitleRef.current;
        baseTitleRef.current = null;
      }
      return;
    }

    if (baseTitleRef.current === null) {
      baseTitleRef.current = document.title;
    }

    document.title = formatTabTitle(state, config, nowMs);
  }, [state, config, nowMs]);

  const start = React.useCallback(
    (overrideTarget?: { subjectId: string | null; taskId: string | null }) => {
      const current = getTimerSnapshot();
      const targetSubject =
        overrideTarget !== undefined ? overrideTarget.subjectId : current.subjectId;
      const targetTask =
        overrideTarget !== undefined ? overrideTarget.taskId : current.taskId;

      const isFocus = current.mode === "stopwatch" || current.phase === "focus";
      if (isFocus && current.status === "idle" && !targetSubject) {
        toast.error("Escolha uma matéria antes de iniciar o foco.");
        return;
      }

      const now = Date.now();
      setNowMs(now);

      commitTimerState((prev) => {
        const withTarget =
          overrideTarget !== undefined
            ? setTimerTarget(prev, targetSubject, targetTask)
            : prev;
        return startTimer(withTarget, configRef.current, now, generateSessionId);
      });
      setAnnouncement(
        current.mode === "stopwatch"
          ? "Cronômetro iniciado."
          : current.phase === "focus"
            ? "Foco iniciado."
            : "Pausa iniciada.",
      );
    },
    [],
  );

  const pause = React.useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    commitTimerState((prev) => pauseTimer(prev, now));
    setAnnouncement("Timer pausado.");
  }, []);

  const toggleStartPause = React.useCallback(() => {
    const current = getTimerSnapshot();
    if (current.status === "running") {
      pause();
    } else {
      start();
    }
  }, [pause, start]);

  const stop = React.useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    const snapshot = getTimerSnapshot();
    const { nextState, record, discardedShortFocus } = stopCurrentSession(
      snapshot,
      configRef.current,
      now,
    );
    commitTimerState(nextState);

    if (record) {
      setAnnouncement("Sessão de foco finalizada.");
      void persistCompletedRecord(record, true);
    } else if (discardedShortFocus) {
      toast.info("Sessão menor que 1 minuto foi descartada.");
      setAnnouncement("Sessão menor que 1 minuto descartada.");
    } else {
      setAnnouncement("Timer encerrado.");
    }
  }, [persistCompletedRecord]);

  const skip = React.useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    const snapshot = getTimerSnapshot();
    const { nextState, record, discardedShortFocus } = skipPomodoroPhase(
      snapshot,
      configRef.current,
      now,
    );
    commitTimerState(nextState);

    if (record) {
      void persistCompletedRecord(record, true);
    } else if (discardedShortFocus) {
      toast.info("Foco menor que 1 minuto descartado ao pular.");
    }
    setAnnouncement(
      nextState.phase === "focus"
        ? "Voltando para a fase de foco."
        : "Fase pulada para a pausa.",
    );
  }, [persistCompletedRecord]);

  const setMode = React.useCallback((mode: TimerMode) => {
    commitTimerState((prev) => switchMode(prev, mode, configRef.current));
  }, []);

  const setTarget = React.useCallback(
    (subjectId: string | null, taskId: string | null) => {
      commitTimerState((prev) => setTimerTarget(prev, subjectId, taskId));
    },
    [],
  );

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
      void queryClient.invalidateQueries({
        queryKey: queryKeys.studySessions.all,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.dashboard.all,
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.journal.all,
      });
      toast.success("Anotações salvas no diário!");
    },
    [queryClient],
  );

  const clearPendingReflection = React.useCallback(() => {
    setPendingReflection(null);
  }, []);

  const displaySeconds = getDisplaySeconds(state, config, nowMs);
  const progressRatio = getProgressRatio(state, config, nowMs);

  const value = React.useMemo<TimerContextValue>(
    () => ({
      state,
      config,
      nowMs,
      displaySeconds,
      progressRatio,
      isRunning: state.status === "running",
      isPaused: state.status === "paused",
      isIdle: state.status === "idle",
      announcement,
      pendingReflection,
      clearPendingReflection,
      start,
      pause,
      toggleStartPause,
      stop,
      skip,
      setMode,
      setTarget,
      updateConfig,
      saveReflection,
    }),
    [
      state,
      config,
      nowMs,
      displaySeconds,
      progressRatio,
      announcement,
      pendingReflection,
      clearPendingReflection,
      start,
      pause,
      toggleStartPause,
      stop,
      skip,
      setMode,
      setTarget,
      updateConfig,
      saveReflection,
    ],
  );

  return (
    <TimerContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </TimerContext.Provider>
  );
}

export function useTimer(): TimerContextValue {
  const ctx = React.useContext(TimerContext);
  if (!ctx) {
    throw new Error("useTimer deve ser usado dentro de <TimerProvider>.");
  }
  return ctx;
}

export function useOptionalTimer(): TimerContextValue | null {
  return React.useContext(TimerContext);
}
