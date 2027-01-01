import { beforeEach, describe, expect, it } from "vitest";
import { createInitialTimerState } from "./timer-engine";
import {
  enqueuePendingSession,
  loadPendingSessions,
  loadTimerState,
  PENDING_SESSIONS_STORAGE_KEY,
  removePendingSession,
  saveTimerState,
  TIMER_STORAGE_KEY,
} from "./timer-storage";
import { DEFAULT_TIMER_CONFIG, type PendingFocusSession } from "./types";

function makePending(
  overrides: Partial<PendingFocusSession>,
): PendingFocusSession {
  return {
    userId: overrides.userId ?? "user-a",
    clientId: overrides.clientId ?? "cid-1",
    subjectId: overrides.subjectId ?? "sub-1",
    taskId: overrides.taskId ?? null,
    sessionType: overrides.sessionType ?? "pomodoro",
    startedAtIso: overrides.startedAtIso ?? "2026-12-24T10:00:00.000Z",
    endedAtIso: overrides.endedAtIso ?? "2026-12-24T10:25:00.000Z",
    durationSeconds: overrides.durationSeconds ?? 1500,
  };
}

describe("timer-storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves and restores valid timer state", () => {
    const fallback = createInitialTimerState(DEFAULT_TIMER_CONFIG);
    const active = createInitialTimerState(DEFAULT_TIMER_CONFIG, {
      status: "running",
      subjectId: "sub-1",
      startedAtMs: 1_700_000_000_000,
      sessionClientId: "client-1",
    });

    saveTimerState(active);
    expect(loadTimerState(fallback)).toEqual(active);
  });

  it("falls back safely when stored JSON is corrupted", () => {
    const fallback = createInitialTimerState(DEFAULT_TIMER_CONFIG);
    window.localStorage.setItem(TIMER_STORAGE_KEY, "{not-valid-json");
    expect(loadTimerState(fallback)).toEqual(fallback);
  });

  it("enqueues pending sessions scoped by userId without duplicating clientId and preserves other accounts", () => {
    const recordA = makePending({ userId: "user-a", clientId: "cid-a" });
    const recordB = makePending({ userId: "user-b", clientId: "cid-b" });

    enqueuePendingSession(recordA);
    enqueuePendingSession(recordA);
    enqueuePendingSession(recordB);

    expect(loadPendingSessions()).toHaveLength(2);
    expect(loadPendingSessions("user-a").map((item) => item.clientId)).toEqual([
      "cid-a",
    ]);
    expect(loadPendingSessions("user-b").map((item) => item.clientId)).toEqual([
      "cid-b",
    ]);

    removePendingSession("cid-a");
    expect(loadPendingSessions("user-a")).toHaveLength(0);
    expect(loadPendingSessions("user-b").map((item) => item.clientId)).toEqual([
      "cid-b",
    ]);
  });

  it("ignores legacy queued items without userId", () => {
    window.localStorage.setItem(
      PENDING_SESSIONS_STORAGE_KEY,
      JSON.stringify([
        {
          clientId: "legacy-1",
          subjectId: "sub-1",
          taskId: null,
          sessionType: "pomodoro",
          startedAtIso: "2026-12-24T10:00:00.000Z",
          endedAtIso: "2026-12-24T10:25:00.000Z",
          durationSeconds: 1500,
        },
      ]),
    );

    expect(loadPendingSessions()).toEqual([]);
    expect(loadPendingSessions("user-a")).toEqual([]);
  });
});
