"use client";

import * as React from "react";
import { toast } from "sonner";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  getDisplaySeconds,
  getProgressRatio,
  pauseTimer,
  setTimerTarget,
  skipPomodoroPhase,
  startTimer,
  stopCurrentSession,
  switchMode,
} from "../domain/timer-engine";
import type { TimerMode } from "../domain/types";
import { useTimerPersistence } from "../hooks/use-timer-persistence";
import { useTimerTicker } from "../hooks/use-timer-ticker";
import {
  commitTimerState,
  getTimerServerSnapshot,
  getTimerSnapshot,
  subscribeTimerStore,
} from "../store/timer-store";
import {
  TimerClockContext,
  TimerContext,
  useOptionalTimer,
  useOptionalTimerClock,
  useTimer,
  useTimerClock,
  type SavedReflectionTarget,
  type TimerClockContextValue,
  type TimerContextValue,
} from "./timer-context";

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
  const state = React.useSyncExternalStore(
    subscribeTimerStore,
    getTimerSnapshot,
    getTimerServerSnapshot,
  );
  const [announcement, setAnnouncement] = React.useState<string>("");

  const {
    config,
    configRef,
    pendingReflection,
    clearPendingReflection,
    persistCompletedRecord,
    updateConfig,
    saveReflection,
  } = useTimerPersistence(configured);

  const { nowMs, setNowMs } = useTimerTicker({
    state,
    config,
    configRef,
    generateSessionId,
    onAnnouncement: setAnnouncement,
    onFocusCompleted: persistCompletedRecord,
  });

  const start = React.useCallback(
    (overrideTarget?: { subjectId: string | null; taskId: string | null }) => {
      const current = getTimerSnapshot();
      const targetSubject =
        overrideTarget !== undefined
          ? overrideTarget.subjectId
          : current.subjectId;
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
    [configRef, setNowMs],
  );

  const pause = React.useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    commitTimerState((prev) => pauseTimer(prev, now));
    setAnnouncement("Timer pausado.");
  }, [setNowMs]);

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
  }, [configRef, persistCompletedRecord, setNowMs]);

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
  }, [configRef, persistCompletedRecord, setNowMs]);

  const setMode = React.useCallback(
    (mode: TimerMode) => {
      commitTimerState((prev) => switchMode(prev, mode, configRef.current));
    },
    [configRef],
  );

  const setTarget = React.useCallback(
    (subjectId: string | null, taskId: string | null) => {
      commitTimerState((prev) => setTimerTarget(prev, subjectId, taskId));
    },
    [],
  );

  // Contexto de controle: NÃO depende de nowMs/displaySeconds/progressRatio
  const controlValue = React.useMemo<TimerContextValue>(
    () => ({
      state,
      config,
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

  const displaySeconds = getDisplaySeconds(state, config, nowMs);
  const progressRatio = getProgressRatio(state, config, nowMs);

  // Contexto do relógio: muda a cada tique apenas para quem exibe tempo/anel
  const clockValue = React.useMemo<TimerClockContextValue>(
    () => ({
      nowMs,
      displaySeconds,
      progressRatio,
    }),
    [nowMs, displaySeconds, progressRatio],
  );

  return (
    <TimerContext.Provider value={controlValue}>
      <TimerClockContext.Provider value={clockValue}>
        {children}
        <div role="status" aria-live="polite" className="sr-only">
          {announcement}
        </div>
      </TimerClockContext.Provider>
    </TimerContext.Provider>
  );
}

export {
  useTimer,
  useOptionalTimer,
  useTimerClock,
  useOptionalTimerClock,
  type SavedReflectionTarget,
};
