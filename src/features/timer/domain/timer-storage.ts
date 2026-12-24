import type { CompletedFocusRecord, PersistedTimerState } from "./types";

export const TIMER_STORAGE_KEY = "diario-de-foco:timer:v1";
export const PENDING_SESSIONS_STORAGE_KEY = "diario-de-foco:pending-sessions:v1";

function isValidPersistedTimerState(value: unknown): value is PersistedTimerState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  const validMode = candidate.mode === "pomodoro" || candidate.mode === "stopwatch";
  const validPhase =
    candidate.phase === "focus" ||
    candidate.phase === "short_break" ||
    candidate.phase === "long_break";
  const validStatus =
    candidate.status === "idle" ||
    candidate.status === "running" ||
    candidate.status === "paused";

  return (
    candidate.version === 1 &&
    validMode &&
    validPhase &&
    validStatus &&
    typeof candidate.accumulatedPausedMs === "number" &&
    typeof candidate.plannedDurationSeconds === "number" &&
    typeof candidate.completedFocusCycles === "number"
  );
}

export function loadTimerState(
  fallback: PersistedTimerState,
  storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null,
): PersistedTimerState {
  if (!storage) {
    return fallback;
  }

  try {
    const raw = storage.getItem(TIMER_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValidPersistedTimerState(parsed)) {
      return fallback;
    }

    return parsed;
  } catch {
    return fallback;
  }
}

export function saveTimerState(
  state: PersistedTimerState,
  storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null,
): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignora erros de quota/storage bloqueado
  }
}

export function loadPendingSessions(
  storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null,
): CompletedFocusRecord[] {
  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(PENDING_SESSIONS_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item): item is CompletedFocusRecord =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as CompletedFocusRecord).clientId === "string" &&
        typeof (item as CompletedFocusRecord).subjectId === "string" &&
        typeof (item as CompletedFocusRecord).durationSeconds === "number",
    );
  } catch {
    return [];
  }
}

export function enqueuePendingSession(
  record: CompletedFocusRecord,
  storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null,
): void {
  if (!storage) {
    return;
  }

  const current = loadPendingSessions(storage);
  if (current.some((item) => item.clientId === record.clientId)) {
    return;
  }

  try {
    storage.setItem(
      PENDING_SESSIONS_STORAGE_KEY,
      JSON.stringify([...current, record]),
    );
  } catch {
    // Ignora falha de storage
  }
}

export function removePendingSession(
  clientId: string,
  storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null,
): void {
  if (!storage) {
    return;
  }

  const next = loadPendingSessions(storage).filter(
    (item) => item.clientId !== clientId,
  );

  try {
    if (next.length === 0) {
      storage.removeItem(PENDING_SESSIONS_STORAGE_KEY);
    } else {
      storage.setItem(PENDING_SESSIONS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignora falha de storage
  }
}
