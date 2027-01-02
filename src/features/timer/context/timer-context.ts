"use client";

import * as React from "react";
import type {
  PersistedTimerState,
  TimerConfig,
  TimerMode,
} from "../domain/types";
import type { SessionReflectionInput } from "../services/timer-service";

export interface SavedReflectionTarget {
  sessionId: string;
  durationSeconds: number;
  subjectId: string;
  taskId: string | null;
}

export interface TimerContextValue {
  state: PersistedTimerState;
  config: TimerConfig;
  isRunning: boolean;
  isPaused: boolean;
  isIdle: boolean;
  announcement: string;
  pendingReflection: SavedReflectionTarget | null;
  clearPendingReflection: () => void;
  start: (overrideTarget?: {
    subjectId: string | null;
    taskId: string | null;
  }) => void;
  pause: () => void;
  toggleStartPause: () => void;
  stop: () => void;
  skip: () => void;
  setMode: (mode: TimerMode) => void;
  setTarget: (subjectId: string | null, taskId: string | null) => void;
  updateConfig: (nextConfig: TimerConfig) => Promise<void>;
  saveReflection: (
    sessionId: string,
    input: SessionReflectionInput,
  ) => Promise<void>;
}

export interface TimerClockContextValue {
  nowMs: number;
  displaySeconds: number;
  progressRatio: number;
}

export const TimerContext = React.createContext<TimerContextValue | null>(null);
export const TimerClockContext =
  React.createContext<TimerClockContextValue | null>(null);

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

export function useTimerClock(): TimerClockContextValue {
  const ctx = React.useContext(TimerClockContext);
  if (!ctx) {
    throw new Error("useTimerClock deve ser usado dentro de <TimerProvider>.");
  }
  return ctx;
}

export function useOptionalTimerClock(): TimerClockContextValue | null {
  return React.useContext(TimerClockContext);
}
