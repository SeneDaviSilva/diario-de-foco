import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StudySession } from "@/types/database";
import {
  enqueuePendingSession,
  loadPendingSessions,
} from "../domain/timer-storage";
import type { CompletedFocusRecord } from "../domain/types";
import {
  flushPendingFocusSessions,
  OFFLINE_QUEUED_MESSAGE,
  persistFocusSessionWithOfflineQueue,
  registerOnlineFlushListener,
  SESSION_EXPIRED_MESSAGE,
} from "./offline-session-sync";

function makeRecord(overrides: Partial<CompletedFocusRecord> = {}): CompletedFocusRecord {
  return {
    clientId: overrides.clientId ?? "cid-1",
    subjectId: overrides.subjectId ?? "sub-1",
    taskId: overrides.taskId ?? null,
    sessionType: overrides.sessionType ?? "pomodoro",
    startedAtIso: overrides.startedAtIso ?? "2027-01-01T10:00:00.000Z",
    endedAtIso: overrides.endedAtIso ?? "2027-01-01T10:25:00.000Z",
    durationSeconds: overrides.durationSeconds ?? 1500,
  };
}

function makeSavedSession(record: CompletedFocusRecord, userId: string): StudySession {
  return {
    id: `saved-${record.clientId}`,
    user_id: userId,
    client_id: record.clientId,
    subject_id: record.subjectId,
    task_id: record.taskId,
    session_type: record.sessionType,
    started_at: record.startedAtIso,
    ended_at: record.endedAtIso,
    duration_seconds: record.durationSeconds,
    notes: null,
    difficulties: null,
    focus_rating: null,
    deleted_at: null,
    created_at: record.endedAtIso,
    updated_at: record.endedAtIso,
  };
}

function makeAuthClient(userId: string | null) {
  const getSession = vi.fn().mockResolvedValue({
    data: {
      session: userId ? { user: { id: userId } } : null,
    },
  });
  return { auth: { getSession } };
}

describe("offline-session-sync", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("uses getSession() and queues offline sessions with userId and offline message", async () => {
    const supabase = makeAuthClient("user-a");
    const recordSession = vi.fn();

    const result = await persistFocusSessionWithOfflineQueue({
      supabase,
      record: makeRecord({ clientId: "off-1" }),
      recordSession,
      isOnline: false,
    });

    expect(supabase.auth.getSession).toHaveBeenCalledTimes(1);
    expect(recordSession).not.toHaveBeenCalled();
    expect(result).toEqual({
      status: "queued-offline",
      message: OFFLINE_QUEUED_MESSAGE,
    });
    if (result.status === "queued-offline") {
      expect(result.message).not.toMatch(/sessão expirada/i);
    }

    expect(loadPendingSessions("user-a")).toHaveLength(1);
    expect(loadPendingSessions("user-a")[0]?.userId).toBe("user-a");
  });

  it("reports session expired only when getSession() returns null", async () => {
    const supabase = makeAuthClient(null);
    const recordSession = vi.fn();

    const result = await persistFocusSessionWithOfflineQueue({
      supabase,
      record: makeRecord({ clientId: "no-auth-1" }),
      recordSession,
      isOnline: true,
    });

    expect(result).toEqual({
      status: "no-session",
      message: SESSION_EXPIRED_MESSAGE,
    });
    expect(loadPendingSessions()).toHaveLength(0);
    expect(recordSession).not.toHaveBeenCalled();
  });

  it("flushes only pending sessions belonging to the currently signed-in userId", async () => {
    enqueuePendingSession({ ...makeRecord({ clientId: "cid-a1" }), userId: "user-a" });
    enqueuePendingSession({ ...makeRecord({ clientId: "cid-b1" }), userId: "user-b" });

    const supabase = makeAuthClient("user-a");
    const recordSession = vi.fn(async (_client, userId: string, record: CompletedFocusRecord) =>
      makeSavedSession(record, userId),
    );

    const result = await flushPendingFocusSessions({
      supabase,
      recordSession,
      isOnline: true,
    });

    expect(supabase.auth.getSession).toHaveBeenCalledTimes(1);
    expect(recordSession).toHaveBeenCalledTimes(1);
    expect(recordSession).toHaveBeenCalledWith(
      supabase,
      "user-a",
      expect.objectContaining({ clientId: "cid-a1" }),
    );
    expect(result).toEqual({ flushedCount: 1, remainingCount: 0 });
    expect(loadPendingSessions("user-a")).toHaveLength(0);
    expect(loadPendingSessions("user-b").map((item) => item.clientId)).toEqual([
      "cid-b1",
    ]);
  });

  it("registers and cleans up the browser online event listener", () => {
    const onOnline = vi.fn();
    const cleanup = registerOnlineFlushListener(onOnline, window);

    window.dispatchEvent(new Event("online"));
    expect(onOnline).toHaveBeenCalledTimes(1);

    cleanup();
    window.dispatchEvent(new Event("online"));
    expect(onOnline).toHaveBeenCalledTimes(1);
  });
});
