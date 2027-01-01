import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StudySession, Subject, Task } from "@/types/database";
import type { JournalSessionsPage } from "../services/journal-service";
import { useJournal } from "./use-journal";

const listJournalSessionsPageMock =
  vi.fn<(client: unknown, params: { offset?: number; filters: { query: string } }) => Promise<JournalSessionsPage>>();
const softDeleteStudySessionMock = vi.fn<() => Promise<void>>();
const listSubjectsMock = vi.fn<() => Promise<Subject[]>>();
const listTasksMock = vi.fn<() => Promise<Task[]>>();

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({}),
}));

vi.mock("@/features/subjects/services/subjects-service", () => ({
  listSubjects: () => listSubjectsMock(),
}));

vi.mock("@/features/tasks/services/tasks-service", () => ({
  listTasks: () => listTasksMock(),
}));

vi.mock("../services/journal-service", () => ({
  JOURNAL_PAGE_SIZE: 1,
  listJournalSessionsPage: (
    client: unknown,
    params: { offset?: number; filters: { query: string } },
  ) => listJournalSessionsPageMock(client, params),
  createManualSession: vi.fn(),
  updateStudySession: vi.fn(),
  softDeleteStudySession: () => softDeleteStudySessionMock(),
  restoreStudySession: vi.fn(),
}));

function makeSession(id: string, startedAt: string): StudySession {
  return {
    id,
    user_id: "u-1",
    client_id: null,
    subject_id: "sub-1",
    task_id: null,
    session_type: "pomodoro",
    started_at: startedAt,
    ended_at: startedAt,
    duration_seconds: 1500,
    notes: null,
    difficulties: null,
    focus_rating: 4,
    deleted_at: null,
    created_at: startedAt,
    updated_at: startedAt,
  };
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }

  return Wrapper;
}

describe("useJournal (useInfiniteQuery)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listSubjectsMock.mockResolvedValue([]);
    listTasksMock.mockResolvedValue([]);
  });

  it("loads paginated pages with fetchNextPage and preserves full-history totals", async () => {
    const s1 = makeSession("s-1", "2027-01-01T14:00:00.000Z");
    const s2 = makeSession("s-2", "2026-12-31T14:00:00.000Z");

    listJournalSessionsPageMock.mockImplementation(async (_client, params) => {
      if ((params.offset ?? 0) === 0) {
        return {
          items: [s1],
          totalCount: 2,
          totalSeconds: 3000,
          nextOffset: 1,
        };
      }
      return {
        items: [s2],
        totalCount: 2,
        totalSeconds: 3000,
        nextOffset: null,
      };
    });

    const { result } = renderHook(
      () =>
        useJournal({
          subjectId: "all",
          period: "all",
          rating: "all",
          query: "revisao",
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.sessions.map((s) => s.id)).toEqual(["s-1"]);
    expect(result.current.totalCount).toBe(2);
    expect(result.current.totalSeconds).toBe(3000);
    expect(result.current.hasNextPage).toBe(true);
    expect(listJournalSessionsPageMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        offset: 0,
        filters: expect.objectContaining({ query: "revisao" }),
      }),
    );

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => {
      expect(result.current.sessions.map((s) => s.id)).toEqual(["s-1", "s-2"]);
    });
    expect(result.current.hasNextPage).toBe(false);
  });

  it("removes a session optimistically on deleteSession and rolls back on failure", async () => {
    const s1 = makeSession("s-1", "2027-01-01T14:00:00.000Z");
    listJournalSessionsPageMock.mockResolvedValue({
      items: [s1],
      totalCount: 1,
      totalSeconds: 1500,
      nextOffset: null,
    });

    let rejectDelete!: (err: Error) => void;
    softDeleteStudySessionMock.mockReturnValue(
      new Promise<void>((_resolve, reject) => {
        rejectDelete = reject;
      }),
    );

    const { result } = renderHook(() => useJournal(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.deleteSession(s1);
    });

    await waitFor(() => {
      expect(result.current.sessions).toHaveLength(0);
    });

    await act(async () => {
      rejectDelete(new Error("Falha ao excluir"));
    });

    await waitFor(() => {
      expect(result.current.sessions.map((s) => s.id)).toEqual(["s-1"]);
    });
  });
});
