import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/query/query-keys";
import type { Subject, Task } from "@/types/database";
import { useTasks } from "./use-tasks";

const listTasksMock = vi.fn<() => Promise<Task[]>>();
const listSubjectsMock = vi.fn<() => Promise<Subject[]>>();
const applyTaskPositionUpdatesMock = vi.fn<() => Promise<void>>();
const softDeleteTaskMock = vi.fn<() => Promise<void>>();
const restoreTaskMock = vi.fn<(client: unknown, id: string) => Promise<Task>>();

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } } }),
    },
  }),
}));

vi.mock("@/features/tasks/services/tasks-service", () => ({
  listTasks: () => listTasksMock(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  applyTaskPositionUpdates: () => applyTaskPositionUpdatesMock(),
  softDeleteTask: () => softDeleteTaskMock(),
  restoreTask: (client: unknown, id: string) => restoreTaskMock(client, id),
}));

vi.mock("@/features/subjects/services/subjects-service", () => ({
  listSubjects: () => listSubjectsMock(),
}));

const SUBJECT: Subject = {
  id: "sub-1",
  user_id: "u-1",
  group_id: null,
  name: "Java",
  color: "#E5533D",
  icon: "code",
  weekly_goal_minutes: 120,
  position: 0,
  archived: false,
  created_at: "2027-01-01T10:00:00.000Z",
  updated_at: "2027-01-01T10:00:00.000Z",
};

const TASK_1: Task = {
  id: "t-1",
  user_id: "u-1",
  subject_id: "sub-1",
  title: "Estudar Streams",
  description: null,
  priority: "medium",
  status: "pending",
  due_date: null,
  estimated_pomodoros: 2,
  position: 0,
  completed_at: null,
  deleted_at: null,
  created_at: "2027-01-01T10:00:00.000Z",
  updated_at: "2027-01-01T10:00:00.000Z",
};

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

  return { Wrapper, queryClient };
}

describe("useTasks (TanStack Query)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listTasksMock.mockResolvedValue([TASK_1]);
    listSubjectsMock.mockResolvedValue([SUBJECT]);
  });

  it("loads tasks and subjects into the shared QueryClient cache", async () => {
    const { Wrapper, queryClient } = createWrapper();
    const { result } = renderHook(() => useTasks(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.tasks).toEqual([TASK_1]);
    expect(result.current.subjects).toEqual([SUBJECT]);
    expect(queryClient.getQueryData(queryKeys.tasks.all)).toEqual([TASK_1]);
    expect(queryClient.getQueryData(queryKeys.subjects.all)).toEqual([SUBJECT]);
  });

  it("updates optimistically on moveTask and rolls back when persistence fails", async () => {
    let rejectMove!: (err: Error) => void;
    applyTaskPositionUpdatesMock.mockReturnValue(
      new Promise<void>((_resolve, reject) => {
        rejectMove = reject;
      }),
    );

    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useTasks(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.moveTask("t-1", "in_progress", null);
    });

    await waitFor(() => {
      expect(result.current.tasks[0]?.status).toBe("in_progress");
    });

    await act(async () => {
      rejectMove(new Error("Falha de rede"));
    });

    await waitFor(() => {
      expect(result.current.tasks[0]?.status).toBe("pending");
    });
  });

  it("removes optimistically on deleteTask and rolls back when persistence fails", async () => {
    let rejectDelete!: (err: Error) => void;
    softDeleteTaskMock.mockReturnValue(
      new Promise<void>((_resolve, reject) => {
        rejectDelete = reject;
      }),
    );

    const { Wrapper } = createWrapper();
    const { result } = renderHook(() => useTasks(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.deleteTask(TASK_1);
    });

    await waitFor(() => {
      expect(result.current.tasks).toHaveLength(0);
    });

    await act(async () => {
      rejectDelete(new Error("Falha ao excluir"));
    });

    await waitFor(() => {
      expect(result.current.tasks).toEqual([TASK_1]);
    });
  });
});
