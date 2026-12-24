import {
  getEndOfWeekSunday,
  getLocalDateKey,
  getStartOfWeekMonday,
} from "@/lib/date";
import type { Task, TaskStatus } from "@/types/database";
import { TASK_STATUS_ORDER } from "../constants";

export type DueFilter = "all" | "overdue" | "today" | "week" | "no_due_date";

export interface TaskFilters {
  subjectId: string; // "all" ou uuid
  status: TaskStatus | "all";
  dueFilter: DueFilter;
  query: string;
}

export interface TaskPositionUpdate {
  id: string;
  status: TaskStatus;
  position: number;
  completed_at: string | null;
}

export interface DueDateLabel {
  text: string;
  isOverdue: boolean;
  isToday: boolean;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function formatDayMonth(dateKey: string): string {
  const [, month, day] = dateKey.split("-");
  if (!month || !day) {
    return dateKey;
  }
  return `${day}/${month}`;
}

export function isTaskOverdue(
  task: Pick<Task, "due_date" | "status">,
  today: Date = new Date(),
): boolean {
  if (!task.due_date || task.status === "completed") {
    return false;
  }
  return task.due_date < getLocalDateKey(today);
}

export function isTaskDueToday(
  task: Pick<Task, "due_date">,
  today: Date = new Date(),
): boolean {
  if (!task.due_date) {
    return false;
  }
  return task.due_date === getLocalDateKey(today);
}

export function isTaskDueThisWeek(
  task: Pick<Task, "due_date">,
  today: Date = new Date(),
): boolean {
  if (!task.due_date) {
    return false;
  }
  const startKey = getLocalDateKey(getStartOfWeekMonday(today));
  const endKey = getLocalDateKey(getEndOfWeekSunday(today));
  return task.due_date >= startKey && task.due_date <= endKey;
}

export function formatDueDateLabel(
  dueDate: string | null,
  status: TaskStatus,
  today: Date = new Date(),
): DueDateLabel | null {
  if (!dueDate) {
    return null;
  }

  const todayKey = getLocalDateKey(today);
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1,
  );
  const tomorrowKey = getLocalDateKey(tomorrow);
  const yesterday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
  );
  const yesterdayKey = getLocalDateKey(yesterday);

  if (status !== "completed" && dueDate < todayKey) {
    return {
      text:
        dueDate === yesterdayKey
          ? "Atrasada · Ontem"
          : `Atrasada · ${formatDayMonth(dueDate)}`,
      isOverdue: true,
      isToday: false,
    };
  }

  if (dueDate === todayKey) {
    return { text: "Hoje", isOverdue: false, isToday: true };
  }

  if (dueDate === tomorrowKey) {
    return { text: "Amanhã", isOverdue: false, isToday: false };
  }

  if (dueDate === yesterdayKey) {
    return { text: "Ontem", isOverdue: false, isToday: false };
  }

  return {
    text: formatDayMonth(dueDate),
    isOverdue: false,
    isToday: false,
  };
}

export function filterTasks(
  tasks: readonly Task[],
  filters: TaskFilters,
  today: Date = new Date(),
): Task[] {
  const normalizedQuery = normalizeSearchText(filters.query);

  return tasks.filter((task) => {
    if (filters.subjectId !== "all" && task.subject_id !== filters.subjectId) {
      return false;
    }

    if (filters.status !== "all" && task.status !== filters.status) {
      return false;
    }

    switch (filters.dueFilter) {
      case "overdue":
        if (!isTaskOverdue(task, today)) return false;
        break;
      case "today":
        if (!isTaskDueToday(task, today)) return false;
        break;
      case "week":
        if (!isTaskDueThisWeek(task, today)) return false;
        break;
      case "no_due_date":
        if (task.due_date !== null) return false;
        break;
      case "all":
      default:
        break;
    }

    if (normalizedQuery) {
      const haystack = normalizeSearchText(
        `${task.title} ${task.description ?? ""}`,
      );
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function sortTasksInColumn(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

export function groupTasksByStatus(
  tasks: readonly Task[],
): Record<TaskStatus, Task[]> {
  const grouped: Record<TaskStatus, Task[]> = {
    pending: [],
    in_progress: [],
    completed: [],
  };

  for (const task of tasks) {
    grouped[task.status].push(task);
  }

  for (const status of TASK_STATUS_ORDER) {
    grouped[status] = sortTasksInColumn(grouped[status]);
  }

  return grouped;
}

export function computeKanbanMove(
  tasks: readonly Task[],
  activeId: string,
  targetStatus: TaskStatus,
  overTaskId?: string | null,
  nowIso: string = new Date().toISOString(),
): { nextTasks: Task[]; updates: TaskPositionUpdate[] } {
  const activeTask = tasks.find((item) => item.id === activeId);
  if (!activeTask) {
    return { nextTasks: [...tasks], updates: [] };
  }

  const grouped = groupTasksByStatus(tasks);
  const sourceStatus = activeTask.status;

  // Remove o item da coluna de origem
  const sourceList = grouped[sourceStatus].filter((item) => item.id !== activeId);
  grouped[sourceStatus] = sourceList;

  const nextCompletedAt =
    targetStatus === "completed"
      ? (activeTask.completed_at ?? nowIso)
      : null;

  const movedTask: Task = {
    ...activeTask,
    status: targetStatus,
    completed_at: nextCompletedAt,
  };

  const targetList = grouped[targetStatus];
  let insertIndex = targetList.length;

  if (overTaskId && overTaskId !== activeId) {
    const foundIndex = targetList.findIndex((item) => item.id === overTaskId);
    if (foundIndex >= 0) {
      insertIndex = foundIndex;
    }
  }

  targetList.splice(insertIndex, 0, movedTask);

  const affectedStatuses = new Set<TaskStatus>([sourceStatus, targetStatus]);
  const updatedById = new Map<string, Task>();
  const updates: TaskPositionUpdate[] = [];

  for (const status of affectedStatuses) {
    grouped[status].forEach((task, index) => {
      const original = tasks.find((item) => item.id === task.id);
      const nextTask: Task = {
        ...task,
        status,
        position: index,
      };
      updatedById.set(task.id, nextTask);

      if (
        !original ||
        original.status !== nextTask.status ||
        original.position !== nextTask.position ||
        original.completed_at !== nextTask.completed_at
      ) {
        updates.push({
          id: nextTask.id,
          status: nextTask.status,
          position: nextTask.position,
          completed_at: nextTask.completed_at,
        });
      }
    });
  }

  const nextTasks = tasks.map((task) => updatedById.get(task.id) ?? task);
  return { nextTasks, updates };
}
