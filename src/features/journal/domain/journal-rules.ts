import {
  getEndOfWeekSunday,
  getLocalDateKey,
  getStartOfWeekMonday,
} from "@/lib/date";
import type { SessionType, StudySession, Subject, Task } from "@/types/database";

export type JournalPeriodFilter =
  | "all"
  | "today"
  | "week"
  | "month"
  | "last_30_days";

export type JournalRatingFilter = "all" | "5" | "4_plus" | "3_plus" | "unrated";

export interface JournalFilters {
  subjectId: string; // "all" ou uuid
  period: JournalPeriodFilter;
  rating: JournalRatingFilter;
  query: string;
}

export interface JournalDayGroup {
  dateKey: string;
  label: string;
  totalSeconds: number;
  sessions: StudySession[];
}

export const JOURNAL_PERIOD_OPTIONS: readonly {
  value: JournalPeriodFilter;
  label: string;
}[] = [
  { value: "all", label: "Todo o período" },
  { value: "today", label: "Hoje" },
  { value: "week", label: "Esta semana" },
  { value: "month", label: "Este mês" },
  { value: "last_30_days", label: "Últimos 30 dias" },
] as const;

export const JOURNAL_RATING_OPTIONS: readonly {
  value: JournalRatingFilter;
  label: string;
}[] = [
  { value: "all", label: "Qualquer nota" },
  { value: "5", label: "Nota 5" },
  { value: "4_plus", label: "4 ou mais" },
  { value: "3_plus", label: "3 ou mais" },
  { value: "unrated", label: "Sem nota" },
] as const;

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function getSessionTypeLabel(type: SessionType): string {
  switch (type) {
    case "pomodoro":
      return "Pomodoro";
    case "stopwatch":
      return "Cronômetro";
    case "manual":
      return "Manual";
  }
}

export function buildSessionTimestamps(
  dateKey: string,
  startTime: string,
  durationMinutes: number,
): { startedAtIso: string; endedAtIso: string; durationSeconds: number } {
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const [hourStr, minuteStr] = startTime.split(":");

  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const hour = Number(hourStr);
  const minute = Number(minuteStr);

  const startedAt = new Date(year, month - 1, day, hour, minute, 0, 0);
  const durationSeconds = Math.min(
    86400,
    Math.max(60, Math.round(durationMinutes) * 60),
  );
  const endedAt = new Date(startedAt.getTime() + durationSeconds * 1000);

  return {
    startedAtIso: startedAt.toISOString(),
    endedAtIso: endedAt.toISOString(),
    durationSeconds,
  };
}

export function extractLocalDateAndTime(isoString: string): {
  dateKey: string;
  timeValue: string;
} {
  const date = new Date(isoString);
  const dateKey = getLocalDateKey(date);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return { dateKey, timeValue: `${hh}:${mm}` };
}

export function formatSessionTimeRange(
  startedAtIso: string,
  endedAtIso: string,
): string {
  const start = extractLocalDateAndTime(startedAtIso).timeValue;
  const end = extractLocalDateAndTime(endedAtIso).timeValue;
  return `${start} – ${end}`;
}

export function formatDayGroupLabel(
  dateKey: string,
  today: Date = new Date(),
): string {
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(year, month - 1, day);

  const todayKey = getLocalDateKey(today);
  const yesterday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
  );
  const yesterdayKey = getLocalDateKey(yesterday);

  const includeYear = year !== today.getFullYear();
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).format(date);

  if (dateKey === todayKey) {
    return `Hoje · ${formatted}`;
  }

  if (dateKey === yesterdayKey) {
    return `Ontem · ${formatted}`;
  }

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function filterSessions(
  sessions: readonly StudySession[],
  filters: JournalFilters,
  subjectMap: Map<string, Subject>,
  taskMap: Map<string, Task>,
  today: Date = new Date(),
): StudySession[] {
  const normalizedQuery = normalizeSearchText(filters.query);
  const todayKey = getLocalDateKey(today);
  const weekStartKey = getLocalDateKey(getStartOfWeekMonday(today));
  const weekEndKey = getLocalDateKey(getEndOfWeekSunday(today));
  const monthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

  const thirtyDaysAgo = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 29,
  );
  const thirtyDaysAgoKey = getLocalDateKey(thirtyDaysAgo);

  return sessions.filter((session) => {
    if (
      filters.subjectId !== "all" &&
      session.subject_id !== filters.subjectId
    ) {
      return false;
    }

    const sessionDateKey = getLocalDateKey(new Date(session.started_at));
    switch (filters.period) {
      case "today":
        if (sessionDateKey !== todayKey) return false;
        break;
      case "week":
        if (sessionDateKey < weekStartKey || sessionDateKey > weekEndKey) {
          return false;
        }
        break;
      case "month":
        if (!sessionDateKey.startsWith(monthPrefix)) return false;
        break;
      case "last_30_days":
        if (sessionDateKey < thirtyDaysAgoKey || sessionDateKey > todayKey) {
          return false;
        }
        break;
      case "all":
      default:
        break;
    }

    switch (filters.rating) {
      case "5":
        if (session.focus_rating !== 5) return false;
        break;
      case "4_plus":
        if (session.focus_rating === null || session.focus_rating < 4) {
          return false;
        }
        break;
      case "3_plus":
        if (session.focus_rating === null || session.focus_rating < 3) {
          return false;
        }
        break;
      case "unrated":
        if (session.focus_rating !== null) return false;
        break;
      case "all":
      default:
        break;
    }

    if (normalizedQuery) {
      const subjectName = subjectMap.get(session.subject_id)?.name ?? "";
      const taskTitle = session.task_id
        ? (taskMap.get(session.task_id)?.title ?? "")
        : "";
      const haystack = normalizeSearchText(
        `${session.notes ?? ""} ${session.difficulties ?? ""} ${subjectName} ${taskTitle}`,
      );
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function groupSessionsByLocalDay(
  sessions: readonly StudySession[],
  today: Date = new Date(),
): JournalDayGroup[] {
  const byDay = new Map<string, StudySession[]>();

  for (const session of sessions) {
    const key = getLocalDateKey(new Date(session.started_at));
    const list = byDay.get(key);
    if (list) {
      list.push(session);
    } else {
      byDay.set(key, [session]);
    }
  }

  const sortedKeys = Array.from(byDay.keys()).sort((a, b) =>
    b.localeCompare(a),
  );

  return sortedKeys.map((dateKey) => {
    const daySessions = (byDay.get(dateKey) ?? []).sort((a, b) =>
      b.started_at.localeCompare(a.started_at),
    );
    const totalSeconds = daySessions.reduce(
      (sum, item) => sum + item.duration_seconds,
      0,
    );

    return {
      dateKey,
      label: formatDayGroupLabel(dateKey, today),
      totalSeconds,
      sessions: daySessions,
    };
  });
}
