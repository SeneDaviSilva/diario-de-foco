import { describe, expect, it } from "vitest";
import type { Task } from "@/types/database";
import {
  computeKanbanMove,
  filterTasks,
  formatDueDateLabel,
  groupTasksByStatus,
  isTaskDueThisWeek,
  isTaskDueToday,
  isTaskOverdue,
} from "./task-rules";

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: overrides.id ?? "t-1",
    user_id: "u-1",
    subject_id: overrides.subject_id ?? "sub-1",
    title: overrides.title ?? "Tarefa",
    description: overrides.description ?? null,
    priority: overrides.priority ?? "medium",
    status: overrides.status ?? "pending",
    due_date: overrides.due_date ?? null,
    estimated_pomodoros: overrides.estimated_pomodoros ?? 2,
    position: overrides.position ?? 0,
    completed_at: overrides.completed_at ?? null,
    deleted_at: null,
    created_at: overrides.created_at ?? "2026-12-20T10:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-12-20T10:00:00.000Z",
  };
}

// Quinta-feira, 24/12/2026 (semana seg 21/12 a dom 27/12)
const TODAY = new Date(2026, 11, 24, 14, 0);

describe("due date helpers", () => {
  it("detects overdue tasks only when not completed", () => {
    expect(
      isTaskOverdue(makeTask({ due_date: "2026-12-23", status: "pending" }), TODAY),
    ).toBe(true);
    expect(
      isTaskOverdue(makeTask({ due_date: "2026-12-23", status: "completed" }), TODAY),
    ).toBe(false);
    expect(
      isTaskOverdue(makeTask({ due_date: "2026-12-24", status: "pending" }), TODAY),
    ).toBe(false);
  });

  it("checks today and Monday-to-Sunday week boundaries", () => {
    expect(isTaskDueToday(makeTask({ due_date: "2026-12-24" }), TODAY)).toBe(true);
    expect(isTaskDueToday(makeTask({ due_date: "2026-12-25" }), TODAY)).toBe(false);

    expect(isTaskDueThisWeek(makeTask({ due_date: "2026-12-21" }), TODAY)).toBe(true); // Segunda
    expect(isTaskDueThisWeek(makeTask({ due_date: "2026-12-27" }), TODAY)).toBe(true); // Domingo
    expect(isTaskDueThisWeek(makeTask({ due_date: "2026-12-20" }), TODAY)).toBe(false); // Domingo anterior
    expect(isTaskDueThisWeek(makeTask({ due_date: "2026-12-28" }), TODAY)).toBe(false); // Próxima segunda
  });

  it("formats due date labels in Portuguese", () => {
    expect(formatDueDateLabel(null, "pending", TODAY)).toBeNull();
    expect(formatDueDateLabel("2026-12-23", "pending", TODAY)).toEqual({
      text: "Atrasada · Ontem",
      isOverdue: true,
      isToday: false,
    });
    expect(formatDueDateLabel("2026-12-20", "pending", TODAY)).toEqual({
      text: "Atrasada · 20/12",
      isOverdue: true,
      isToday: false,
    });
    expect(formatDueDateLabel("2026-12-24", "pending", TODAY)).toEqual({
      text: "Hoje",
      isOverdue: false,
      isToday: true,
    });
    expect(formatDueDateLabel("2026-12-25", "pending", TODAY)).toEqual({
      text: "Amanhã",
      isOverdue: false,
      isToday: false,
    });
  });
});

describe("filterTasks", () => {
  const sample = [
    makeTask({
      id: "1",
      subject_id: "math",
      status: "pending",
      due_date: "2026-12-22",
      title: "Lista de Álgebra Linear",
    }),
    makeTask({
      id: "2",
      subject_id: "eng",
      status: "in_progress",
      due_date: "2026-12-24",
      title: "Reading practice",
      description: "Capítulo 3",
    }),
    makeTask({
      id: "3",
      subject_id: "math",
      status: "completed",
      due_date: "2026-12-21",
      title: "Revisão de limites",
    }),
    makeTask({
      id: "4",
      subject_id: "math",
      status: "pending",
      due_date: null,
      title: "Assistir aula extra",
    }),
  ];

  it("filters by subject, status, due date, and accent-insensitive query", () => {
    expect(
      filterTasks(
        sample,
        { subjectId: "math", status: "all", dueFilter: "all", query: "algebra" },
        TODAY,
      ).map((t) => t.id),
    ).toEqual(["1"]);

    expect(
      filterTasks(
        sample,
        { subjectId: "all", status: "all", dueFilter: "overdue", query: "" },
        TODAY,
      ).map((t) => t.id),
    ).toEqual(["1"]);

    expect(
      filterTasks(
        sample,
        { subjectId: "all", status: "all", dueFilter: "no_due_date", query: "" },
        TODAY,
      ).map((t) => t.id),
    ).toEqual(["4"]);

    expect(
      filterTasks(
        sample,
        { subjectId: "all", status: "in_progress", dueFilter: "today", query: "capitulo" },
        TODAY,
      ).map((t) => t.id),
    ).toEqual(["2"]);
  });
});

describe("groupTasksByStatus and computeKanbanMove", () => {
  it("groups and sorts tasks by position ascending", () => {
    const grouped = groupTasksByStatus([
      makeTask({ id: "b", status: "pending", position: 2 }),
      makeTask({ id: "a", status: "pending", position: 0 }),
      makeTask({ id: "c", status: "completed", position: 0 }),
    ]);

    expect(grouped.pending.map((t) => t.id)).toEqual(["a", "b"]);
    expect(grouped.completed.map((t) => t.id)).toEqual(["c"]);
    expect(grouped.in_progress).toEqual([]);
  });

  it("moves task across columns and sets completed_at", () => {
    const nowIso = "2026-12-24T17:00:00.000Z";
    const initial = [
      makeTask({ id: "a", status: "pending", position: 0 }),
      makeTask({ id: "b", status: "pending", position: 1 }),
      makeTask({ id: "c", status: "completed", position: 0, completed_at: "2026-12-20T12:00:00.000Z" }),
    ];

    const { nextTasks, updates } = computeKanbanMove(
      initial,
      "a",
      "completed",
      "c",
      nowIso,
    );

    const moved = nextTasks.find((item) => item.id === "a");
    expect(moved?.status).toBe("completed");
    expect(moved?.position).toBe(0);
    expect(moved?.completed_at).toBe(nowIso);

    const oldCompleted = nextTasks.find((item) => item.id === "c");
    expect(oldCompleted?.position).toBe(1);

    const remainingPending = nextTasks.find((item) => item.id === "b");
    expect(remainingPending?.position).toBe(0);

    expect(updates.length).toBeGreaterThanOrEqual(3);
  });

  it("clears completed_at when moving out of completed", () => {
    const initial = [
      makeTask({
        id: "c",
        status: "completed",
        position: 0,
        completed_at: "2026-12-20T12:00:00.000Z",
      }),
    ];

    const { nextTasks } = computeKanbanMove(initial, "c", "in_progress", null);
    expect(nextTasks[0]?.status).toBe("in_progress");
    expect(nextTasks[0]?.completed_at).toBeNull();
  });

  it("reorders tasks inside the same column", () => {
    const initial = [
      makeTask({ id: "1", status: "pending", position: 0 }),
      makeTask({ id: "2", status: "pending", position: 1 }),
      makeTask({ id: "3", status: "pending", position: 2 }),
    ];

    const { nextTasks } = computeKanbanMove(initial, "3", "pending", "1");
    const ordered = groupTasksByStatus(nextTasks).pending.map((item) => item.id);
    expect(ordered).toEqual(["3", "1", "2"]);
  });
});
