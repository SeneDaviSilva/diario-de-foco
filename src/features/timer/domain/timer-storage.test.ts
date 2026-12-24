import { beforeEach, describe, expect, it } from "vitest";
import { createInitialTimerState } from "./timer-engine";
import {
  enqueuePendingSession,
  loadPendingSessions,
  loadTimerState,
  removePendingSession,
  saveTimerState,
  TIMER_STORAGE_KEY,
} from "./timer-storage";
import { DEFAULT_TIMER_CONFIG, type CompletedFocusRecord } from "./types";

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

  it("enqueues pending sessions without duplicating clientId and removes them cleanly", () => {
    const record: CompletedFocusRecord = {
      clientId: "cid-1",
      subjectId: "sub-1",
      taskId: null,
      sessionType: "pomodoro",
      startedAtIso: "2026-12-24T10:00:00.000Z",
      endedAtIso: "2026-12-24T10:25:00.000Z",
      durationSeconds: 1500,
    };

    enqueuePendingSession(record);
    enqueuePendingSession(record);
    expect(loadPendingSessions()).toHaveLength(1);

    removePendingSession("cid-1");
    expect(loadPendingSessions()).toHaveLength(0);
  });
});
