import { formatTimerClock } from "@/lib/utils";
import type {
  CompletedFocusRecord,
  CompletePhaseResult,
  PersistedTimerState,
  StopOrSkipResult,
  TimerConfig,
  TimerMode,
  TimerPhase,
} from "./types";

export const MIN_VALID_FOCUS_SECONDS = 60;
export const MAX_SESSION_SECONDS = 86400;

export function getPhaseDurationSeconds(
  phase: TimerPhase,
  config: TimerConfig,
): number {
  switch (phase) {
    case "short_break":
      return Math.max(1, Math.round(config.shortBreakMinutes)) * 60;
    case "long_break":
      return Math.max(1, Math.round(config.longBreakMinutes)) * 60;
    case "focus":
    default:
      return Math.max(1, Math.round(config.focusMinutes)) * 60;
  }
}

export function createInitialTimerState(
  config: TimerConfig,
  overrides?: Partial<PersistedTimerState>,
): PersistedTimerState {
  const mode: TimerMode = overrides?.mode ?? "pomodoro";
  const phase: TimerPhase = overrides?.phase ?? "focus";

  return {
    version: 1,
    mode,
    phase,
    status: "idle",
    sessionClientId: null,
    startedAtMs: null,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    plannedDurationSeconds:
      mode === "pomodoro" ? getPhaseDurationSeconds(phase, config) : 0,
    completedFocusCycles: 0,
    subjectId: null,
    taskId: null,
    lastFinalizedClientId: null,
    ...overrides,
  };
}

export function getElapsedMs(
  state: PersistedTimerState,
  nowMs: number,
): number {
  if (state.status === "idle" || state.startedAtMs === null) {
    return 0;
  }

  const referenceMs =
    state.status === "paused" && state.pausedAtMs !== null
      ? state.pausedAtMs
      : nowMs;

  return Math.max(0, referenceMs - state.startedAtMs - state.accumulatedPausedMs);
}

export function getDisplaySeconds(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
): number {
  if (state.mode === "stopwatch") {
    return Math.floor(getElapsedMs(state, nowMs) / 1000);
  }

  const plannedSeconds =
    state.status === "idle"
      ? getPhaseDurationSeconds(state.phase, config)
      : state.plannedDurationSeconds;

  if (state.status === "idle") {
    return plannedSeconds;
  }

  const remainingMs = plannedSeconds * 1000 - getElapsedMs(state, nowMs);
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

export function getProgressRatio(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
): number {
  if (state.mode === "stopwatch") {
    if (state.status === "idle") {
      return 0;
    }
    const elapsedSeconds = getElapsedMs(state, nowMs) / 1000;
    return (elapsedSeconds % 60) / 60;
  }

  const plannedSeconds =
    state.status === "idle"
      ? getPhaseDurationSeconds(state.phase, config)
      : state.plannedDurationSeconds;

  if (plannedSeconds <= 0 || state.status === "idle") {
    return 0;
  }

  const ratio = getElapsedMs(state, nowMs) / (plannedSeconds * 1000);
  return Math.min(1, Math.max(0, ratio));
}

export function hasPomodoroCompleted(
  state: PersistedTimerState,
  nowMs: number,
): boolean {
  if (state.mode !== "pomodoro" || state.status !== "running") {
    return false;
  }
  if (state.plannedDurationSeconds <= 0 || state.startedAtMs === null) {
    return false;
  }
  return getElapsedMs(state, nowMs) >= state.plannedDurationSeconds * 1000;
}

export function startTimer(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
  generateId: () => string,
): PersistedTimerState {
  if (state.status === "running") {
    return state;
  }

  if (state.status === "paused" && state.pausedAtMs !== null) {
    const pauseDelta = Math.max(0, nowMs - state.pausedAtMs);
    return {
      ...state,
      status: "running",
      pausedAtMs: null,
      accumulatedPausedMs: state.accumulatedPausedMs + pauseDelta,
    };
  }

  const isFocusSession = state.mode === "stopwatch" || state.phase === "focus";

  return {
    ...state,
    status: "running",
    sessionClientId: isFocusSession ? generateId() : null,
    startedAtMs: nowMs,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    plannedDurationSeconds:
      state.mode === "pomodoro"
        ? getPhaseDurationSeconds(state.phase, config)
        : 0,
  };
}

export function pauseTimer(
  state: PersistedTimerState,
  nowMs: number,
): PersistedTimerState {
  if (state.status !== "running") {
    return state;
  }

  return {
    ...state,
    status: "paused",
    pausedAtMs: nowMs,
  };
}

export function switchMode(
  state: PersistedTimerState,
  mode: TimerMode,
  config: TimerConfig,
): PersistedTimerState {
  if (state.status !== "idle" || state.mode === mode) {
    return state;
  }

  return {
    ...state,
    mode,
    phase: "focus",
    sessionClientId: null,
    startedAtMs: null,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    plannedDurationSeconds:
      mode === "pomodoro" ? getPhaseDurationSeconds("focus", config) : 0,
  };
}

export function setTimerTarget(
  state: PersistedTimerState,
  subjectId: string | null,
  taskId: string | null,
): PersistedTimerState {
  if (state.subjectId === subjectId && state.taskId === taskId) {
    return state;
  }

  return {
    ...state,
    subjectId,
    taskId,
  };
}

export function syncIdleDurationWithConfig(
  state: PersistedTimerState,
  config: TimerConfig,
): PersistedTimerState {
  if (state.status !== "idle" || state.mode !== "pomodoro") {
    return state;
  }

  const nextPlanned = getPhaseDurationSeconds(state.phase, config);
  if (state.plannedDurationSeconds === nextPlanned) {
    return state;
  }

  return {
    ...state,
    plannedDurationSeconds: nextPlanned,
  };
}

function getNextPhaseAfterFocus(
  completedCyclesAfterThis: number,
  config: TimerConfig,
): { nextPhase: TimerPhase; nextCycles: number } {
  const threshold = Math.max(1, Math.round(config.cyclesBeforeLongBreak));
  if (completedCyclesAfterThis >= threshold) {
    return { nextPhase: "long_break", nextCycles: 0 };
  }
  return { nextPhase: "short_break", nextCycles: completedCyclesAfterThis };
}

function buildElapsedFocusRecord(
  state: PersistedTimerState,
  nowMs: number,
): { record: CompletedFocusRecord | null; discardedShortFocus: boolean } {
  const isFocus = state.mode === "stopwatch" || state.phase === "focus";
  if (
    !isFocus ||
    state.status === "idle" ||
    state.startedAtMs === null ||
    !state.sessionClientId ||
    state.sessionClientId === state.lastFinalizedClientId
  ) {
    return { record: null, discardedShortFocus: false };
  }

  const elapsedSeconds = Math.floor(getElapsedMs(state, nowMs) / 1000);
  if (elapsedSeconds < MIN_VALID_FOCUS_SECONDS) {
    return { record: null, discardedShortFocus: elapsedSeconds > 0 };
  }

  if (!state.subjectId) {
    return { record: null, discardedShortFocus: false };
  }

  const clampedSeconds = Math.min(elapsedSeconds, MAX_SESSION_SECONDS);
  const effectiveEndMs = Math.max(state.startedAtMs + 1000, nowMs);

  return {
    record: {
      clientId: state.sessionClientId,
      subjectId: state.subjectId,
      taskId: state.taskId,
      sessionType: state.mode,
      startedAtIso: new Date(state.startedAtMs).toISOString(),
      endedAtIso: new Date(effectiveEndMs).toISOString(),
      durationSeconds: clampedSeconds,
    },
    discardedShortFocus: false,
  };
}

export function completeCurrentPhase(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
  generateId: () => string,
): CompletePhaseResult {
  if (state.mode !== "pomodoro" || state.status === "idle") {
    return { nextState: state, record: null };
  }

  if (state.phase === "focus") {
    const canRecord =
      state.startedAtMs !== null &&
      Boolean(state.sessionClientId) &&
      state.sessionClientId !== state.lastFinalizedClientId &&
      Boolean(state.subjectId) &&
      state.plannedDurationSeconds >= MIN_VALID_FOCUS_SECONDS;

    const plannedSeconds = Math.min(
      state.plannedDurationSeconds,
      MAX_SESSION_SECONDS,
    );

    let record: CompletedFocusRecord | null = null;
    if (canRecord && state.startedAtMs !== null && state.sessionClientId && state.subjectId) {
      const exactEndMs =
        state.startedAtMs + state.accumulatedPausedMs + plannedSeconds * 1000;
      record = {
        clientId: state.sessionClientId,
        subjectId: state.subjectId,
        taskId: state.taskId,
        sessionType: "pomodoro",
        startedAtIso: new Date(state.startedAtMs).toISOString(),
        endedAtIso: new Date(Math.max(state.startedAtMs + 1000, exactEndMs)).toISOString(),
        durationSeconds: plannedSeconds,
      };
    }

    const { nextPhase, nextCycles } = getNextPhaseAfterFocus(
      state.completedFocusCycles + 1,
      config,
    );
    const nextDuration = getPhaseDurationSeconds(nextPhase, config);

    const nextState: PersistedTimerState = {
      ...state,
      phase: nextPhase,
      status: config.autoStartBreak ? "running" : "idle",
      sessionClientId: null,
      startedAtMs: config.autoStartBreak ? nowMs : null,
      pausedAtMs: null,
      accumulatedPausedMs: 0,
      plannedDurationSeconds: nextDuration,
      completedFocusCycles: nextCycles,
      lastFinalizedClientId:
        state.sessionClientId ?? state.lastFinalizedClientId,
    };

    return { nextState, record };
  }

  // Fim de pausa curta ou longa — nunca gera sessão de estudo
  const nextFocusDuration = getPhaseDurationSeconds("focus", config);
  const nextState: PersistedTimerState = {
    ...state,
    phase: "focus",
    status: config.autoStartFocus ? "running" : "idle",
    sessionClientId: config.autoStartFocus ? generateId() : null,
    startedAtMs: config.autoStartFocus ? nowMs : null,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    plannedDurationSeconds: nextFocusDuration,
  };

  return { nextState, record: null };
}

export function stopCurrentSession(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
): StopOrSkipResult {
  if (state.status === "idle") {
    return { nextState: state, record: null, discardedShortFocus: false };
  }

  const { record, discardedShortFocus } = buildElapsedFocusRecord(state, nowMs);

  const nextState: PersistedTimerState = {
    ...state,
    status: "idle",
    sessionClientId: null,
    startedAtMs: null,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    plannedDurationSeconds:
      state.mode === "pomodoro"
        ? getPhaseDurationSeconds(state.phase, config)
        : 0,
    lastFinalizedClientId:
      state.sessionClientId ?? state.lastFinalizedClientId,
  };

  return { nextState, record, discardedShortFocus };
}

export function skipPomodoroPhase(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
): StopOrSkipResult {
  if (state.mode !== "pomodoro") {
    return { nextState: state, record: null, discardedShortFocus: false };
  }

  if (state.phase === "focus") {
    const { record, discardedShortFocus } =
      state.status === "idle"
        ? { record: null, discardedShortFocus: false }
        : buildElapsedFocusRecord(state, nowMs);

    const countedCycle = record
      ? state.completedFocusCycles + 1
      : state.completedFocusCycles;

    const { nextPhase, nextCycles } = record
      ? getNextPhaseAfterFocus(countedCycle, config)
      : { nextPhase: "short_break" as TimerPhase, nextCycles: state.completedFocusCycles };

    const nextState: PersistedTimerState = {
      ...state,
      phase: nextPhase,
      status: "idle",
      sessionClientId: null,
      startedAtMs: null,
      pausedAtMs: null,
      accumulatedPausedMs: 0,
      plannedDurationSeconds: getPhaseDurationSeconds(nextPhase, config),
      completedFocusCycles: nextCycles,
      lastFinalizedClientId:
        state.sessionClientId ?? state.lastFinalizedClientId,
    };

    return { nextState, record, discardedShortFocus };
  }

  const nextState: PersistedTimerState = {
    ...state,
    phase: "focus",
    status: "idle",
    sessionClientId: null,
    startedAtMs: null,
    pausedAtMs: null,
    accumulatedPausedMs: 0,
    plannedDurationSeconds: getPhaseDurationSeconds("focus", config),
  };

  return { nextState, record: null, discardedShortFocus: false };
}

export function getPhaseLabel(
  mode: TimerMode,
  phase: TimerPhase,
): string {
  if (mode === "stopwatch") {
    return "Cronômetro";
  }

  switch (phase) {
    case "short_break":
      return "Pausa curta";
    case "long_break":
      return "Pausa longa";
    case "focus":
    default:
      return "Foco";
  }
}

export function formatTabTitle(
  state: PersistedTimerState,
  config: TimerConfig,
  nowMs: number,
): string {
  if (state.status === "idle") {
    return "Foco — Diário de Foco";
  }

  const clock = formatTimerClock(getDisplaySeconds(state, config, nowMs));
  const label = getPhaseLabel(state.mode, state.phase);
  const pausedSuffix = state.status === "paused" ? " (Pausado)" : "";
  return `${clock} • ${label}${pausedSuffix} — Diário de Foco`;
}
