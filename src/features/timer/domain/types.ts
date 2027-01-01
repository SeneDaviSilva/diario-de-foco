export type TimerMode = "pomodoro" | "stopwatch";
export type TimerPhase = "focus" | "short_break" | "long_break";
export type TimerStatus = "idle" | "running" | "paused";

export interface TimerConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesBeforeLongBreak: number;
  autoStartBreak: boolean;
  autoStartFocus: boolean;
  soundEnabled: boolean;
  notificationsEnabled: boolean;
}

export const DEFAULT_TIMER_CONFIG: TimerConfig = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  autoStartBreak: false,
  autoStartFocus: false,
  soundEnabled: true,
  notificationsEnabled: false,
};

export interface PersistedTimerState {
  version: 1;
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
  sessionClientId: string | null;
  startedAtMs: number | null;
  pausedAtMs: number | null;
  accumulatedPausedMs: number;
  plannedDurationSeconds: number;
  completedFocusCycles: number;
  subjectId: string | null;
  taskId: string | null;
  lastFinalizedClientId: string | null;
}

export interface CompletedFocusRecord {
  clientId: string;
  subjectId: string;
  taskId: string | null;
  sessionType: "pomodoro" | "stopwatch";
  startedAtIso: string;
  endedAtIso: string;
  durationSeconds: number;
}

export interface PendingFocusSession extends CompletedFocusRecord {
  userId: string;
}

export interface CompletePhaseResult {
  nextState: PersistedTimerState;
  record: CompletedFocusRecord | null;
}

export interface StopOrSkipResult {
  nextState: PersistedTimerState;
  record: CompletedFocusRecord | null;
  discardedShortFocus: boolean;
}
