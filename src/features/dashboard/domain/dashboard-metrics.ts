import {
  getEndOfWeekSunday,
  getLocalDateKey,
  getStartOfWeekMonday,
} from "@/lib/date";
import type { StudySession, Subject, Task } from "@/types/database";

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
}

export interface PeriodTotals {
  todaySeconds: number;
  weekSeconds: number;
  monthSeconds: number;
  totalSeconds: number;
}

export interface DailyChartPoint {
  dateKey: string;
  label: string;
  hours: number;
  minutes: number;
  seconds: number;
}

export interface SubjectDistributionItem {
  subjectId: string;
  name: string;
  color: string;
  seconds: number;
  minutes: number;
  percentage: number;
}

export interface WeeklyGoalProgress {
  subjectId: string;
  name: string;
  color: string;
  goalMinutes: number;
  completedMinutes: number;
  percentage: number;
  rawPercentage: number;
  achieved: boolean;
}

export interface HeatmapDay {
  dateKey: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
}

export interface HeatmapMonthLabel {
  label: string;
  weekIndex: number;
}

export interface AnnualHeatmapData {
  weeks: HeatmapDay[][];
  months: HeatmapMonthLabel[];
  totalActiveDays: number;
}

export interface TaskSummary {
  completedCount: number;
  inProgressCount: number;
  pendingCount: number;
  totalCount: number;
  completionRate: number;
  overdueTasks: Task[];
  upcomingTasks: Task[];
}

function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function parseDateKeyToLocalDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function buildDailySecondsMap(
  sessions: readonly StudySession[],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const session of sessions) {
    const key = getLocalDateKey(new Date(session.started_at));
    map.set(key, (map.get(key) ?? 0) + session.duration_seconds);
  }
  return map;
}

export function calculateStreak(
  sessions: readonly StudySession[],
  today: Date,
): StreakSummary {
  if (sessions.length === 0) {
    return { currentStreak: 0, longestStreak: 0, studiedToday: false };
  }

  const uniqueKeys = new Set<string>();
  for (const session of sessions) {
    if (session.duration_seconds > 0) {
      uniqueKeys.add(getLocalDateKey(new Date(session.started_at)));
    }
  }

  if (uniqueKeys.size === 0) {
    return { currentStreak: 0, longestStreak: 0, studiedToday: false };
  }

  const sortedKeys = Array.from(uniqueKeys).sort((a, b) => a.localeCompare(b));
  let longestStreak = 1;
  let runningStreak = 1;

  for (let index = 1; index < sortedKeys.length; index++) {
    const prevDate = parseDateKeyToLocalDate(sortedKeys[index - 1]);
    const expectedNextKey = getLocalDateKey(addLocalDays(prevDate, 1));
    if (sortedKeys[index] === expectedNextKey) {
      runningStreak += 1;
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak;
      }
    } else {
      runningStreak = 1;
    }
  }

  const todayKey = getLocalDateKey(today);
  const yesterdayKey = getLocalDateKey(addLocalDays(today, -1));
  const studiedToday = uniqueKeys.has(todayKey);

  let currentStreak = 0;
  let cursor: Date | null = studiedToday
    ? new Date(today.getFullYear(), today.getMonth(), today.getDate())
    : uniqueKeys.has(yesterdayKey)
      ? addLocalDays(today, -1)
      : null;

  while (cursor && uniqueKeys.has(getLocalDateKey(cursor))) {
    currentStreak += 1;
    cursor = addLocalDays(cursor, -1);
  }

  return { currentStreak, longestStreak, studiedToday };
}

export function calculatePeriodTotals(
  sessions: readonly StudySession[],
  today: Date,
): PeriodTotals {
  const todayKey = getLocalDateKey(today);
  const weekStartKey = getLocalDateKey(getStartOfWeekMonday(today));
  const weekEndKey = getLocalDateKey(getEndOfWeekSunday(today));
  const monthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

  let todaySeconds = 0;
  let weekSeconds = 0;
  let monthSeconds = 0;
  let totalSeconds = 0;

  for (const session of sessions) {
    const key = getLocalDateKey(new Date(session.started_at));
    const seconds = session.duration_seconds;
    totalSeconds += seconds;

    if (key === todayKey) {
      todaySeconds += seconds;
    }
    if (key >= weekStartKey && key <= weekEndKey) {
      weekSeconds += seconds;
    }
    if (key.startsWith(monthPrefix)) {
      monthSeconds += seconds;
    }
  }

  return { todaySeconds, weekSeconds, monthSeconds, totalSeconds };
}

export function buildDailyHoursSeries(
  sessions: readonly StudySession[],
  days: 7 | 14 | 30,
  today: Date,
): DailyChartPoint[] {
  const dailyMap = buildDailySecondsMap(sessions);
  const shortFormatter = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
  });
  const dayMonthFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });

  const points: DailyChartPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = addLocalDays(today, -offset);
    const dateKey = getLocalDateKey(day);
    const seconds = dailyMap.get(dateKey) ?? 0;
    const minutes = Math.round(seconds / 60);
    const hours = Number((seconds / 3600).toFixed(2));
    const rawLabel =
      days === 7
        ? shortFormatter.format(day).replace(".", "")
        : dayMonthFormatter.format(day);

    points.push({
      dateKey,
      label: rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1),
      hours,
      minutes,
      seconds,
    });
  }

  return points;
}

export function buildSubjectDistribution(
  sessions: readonly StudySession[],
  subjects: readonly Subject[],
  period: "week" | "month" | "all",
  today: Date,
): SubjectDistributionItem[] {
  const weekStartKey = getLocalDateKey(getStartOfWeekMonday(today));
  const weekEndKey = getLocalDateKey(getEndOfWeekSunday(today));
  const monthPrefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;

  const subjectMap = new Map(subjects.map((item) => [item.id, item]));
  const totalsBySubject = new Map<string, number>();
  let grandTotal = 0;

  for (const session of sessions) {
    const key = getLocalDateKey(new Date(session.started_at));
    if (period === "week" && (key < weekStartKey || key > weekEndKey)) {
      continue;
    }
    if (period === "month" && !key.startsWith(monthPrefix)) {
      continue;
    }

    totalsBySubject.set(
      session.subject_id,
      (totalsBySubject.get(session.subject_id) ?? 0) + session.duration_seconds,
    );
    grandTotal += session.duration_seconds;
  }

  if (grandTotal === 0) {
    return [];
  }

  return Array.from(totalsBySubject.entries())
    .map(([subjectId, seconds]) => {
      const subject = subjectMap.get(subjectId);
      return {
        subjectId,
        name: subject?.name ?? "Matéria",
        color: subject?.color ?? "#475569",
        seconds,
        minutes: Math.round(seconds / 60),
        percentage: Math.round((seconds / grandTotal) * 100),
      };
    })
    .sort((a, b) => b.seconds - a.seconds);
}

export function buildWeeklySubjectGoals(
  sessions: readonly StudySession[],
  subjects: readonly Subject[],
  today: Date,
): WeeklyGoalProgress[] {
  const weekStartKey = getLocalDateKey(getStartOfWeekMonday(today));
  const weekEndKey = getLocalDateKey(getEndOfWeekSunday(today));

  const weekSecondsBySubject = new Map<string, number>();
  for (const session of sessions) {
    const key = getLocalDateKey(new Date(session.started_at));
    if (key < weekStartKey || key > weekEndKey) {
      continue;
    }
    weekSecondsBySubject.set(
      session.subject_id,
      (weekSecondsBySubject.get(session.subject_id) ?? 0) +
        session.duration_seconds,
    );
  }

  return subjects
    .filter((subject) => !subject.archived && subject.weekly_goal_minutes > 0)
    .map((subject) => {
      const completedMinutes = Math.floor(
        (weekSecondsBySubject.get(subject.id) ?? 0) / 60,
      );
      const rawPercentage = Math.round(
        (completedMinutes / subject.weekly_goal_minutes) * 100,
      );
      return {
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        goalMinutes: subject.weekly_goal_minutes,
        completedMinutes,
        percentage: Math.min(100, rawPercentage),
        rawPercentage,
        achieved: completedMinutes >= subject.weekly_goal_minutes,
      };
    })
    .sort((a, b) => b.rawPercentage - a.rawPercentage);
}

function getHeatmapLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

export function buildAnnualHeatmap(
  sessions: readonly StudySession[],
  today: Date,
): AnnualHeatmapData {
  const dailyMap = buildDailySecondsMap(sessions);
  const todayKey = getLocalDateKey(today);
  const currentWeekMonday = getStartOfWeekMonday(today);
  const startMonday = addLocalDays(currentWeekMonday, -52 * 7);

  const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "short" });
  const weeks: HeatmapDay[][] = [];
  const months: HeatmapMonthLabel[] = [];
  let lastMonthKey = "";
  let totalActiveDays = 0;

  for (let weekIndex = 0; weekIndex <= 52; weekIndex++) {
    const column: HeatmapDay[] = [];
    const weekStartDate = addLocalDays(startMonday, weekIndex * 7);
    const monthKey = `${weekStartDate.getFullYear()}-${weekStartDate.getMonth()}`;
    if (monthKey !== lastMonthKey) {
      const label = monthFormatter.format(weekStartDate).replace(".", "");
      months.push({
        label: label.charAt(0).toUpperCase() + label.slice(1),
        weekIndex,
      });
      lastMonthKey = monthKey;
    }

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = addLocalDays(weekStartDate, dayOffset);
      const dateKey = getLocalDateKey(date);
      const isFuture = dateKey > todayKey;
      const minutes = isFuture
        ? 0
        : Math.floor((dailyMap.get(dateKey) ?? 0) / 60);

      if (!isFuture && minutes > 0) {
        totalActiveDays += 1;
      }

      column.push({
        dateKey,
        minutes,
        level: isFuture ? 0 : getHeatmapLevel(minutes),
        isFuture,
      });
    }

    weeks.push(column);
  }

  return { weeks, months, totalActiveDays };
}

export function buildTaskSummary(
  tasks: readonly Task[],
  today: Date,
): TaskSummary {
  const todayKey = getLocalDateKey(today);
  const horizonKey = getLocalDateKey(addLocalDays(today, 14));

  let completedCount = 0;
  let inProgressCount = 0;
  let pendingCount = 0;
  const overdueTasks: Task[] = [];
  const upcomingTasks: Task[] = [];

  for (const task of tasks) {
    if (task.status === "completed") {
      completedCount += 1;
      continue;
    }

    if (task.status === "in_progress") {
      inProgressCount += 1;
    } else {
      pendingCount += 1;
    }

    if (task.due_date) {
      if (task.due_date < todayKey) {
        overdueTasks.push(task);
      } else if (task.due_date <= horizonKey) {
        upcomingTasks.push(task);
      }
    }
  }

  overdueTasks.sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  upcomingTasks.sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""));

  const totalCount = tasks.length;
  const completionRate =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    completedCount,
    inProgressCount,
    pendingCount,
    totalCount,
    completionRate,
    overdueTasks,
    upcomingTasks: upcomingTasks.slice(0, 6),
  };
}

export function buildDailyHoursSeriesFromTotals(
  dailyTotals: ReadonlyArray<{ dateKey: string; seconds: number }>,
  days: 7 | 14 | 30,
  today: Date,
): DailyChartPoint[] {
  const dailyMap = new Map<string, number>();
  for (const entry of dailyTotals) {
    dailyMap.set(entry.dateKey, (dailyMap.get(entry.dateKey) ?? 0) + entry.seconds);
  }

  const shortFormatter = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
  });
  const dayMonthFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });

  const points: DailyChartPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const day = addLocalDays(today, -offset);
    const dateKey = getLocalDateKey(day);
    const seconds = dailyMap.get(dateKey) ?? 0;
    const minutes = Math.round(seconds / 60);
    const hours = Number((seconds / 3600).toFixed(2));
    const rawLabel =
      days === 7
        ? shortFormatter.format(day).replace(".", "")
        : dayMonthFormatter.format(day);

    points.push({
      dateKey,
      label: rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1),
      hours,
      minutes,
      seconds,
    });
  }

  return points;
}

export function buildSubjectDistributionFromTotals(
  subjectTotals: ReadonlyArray<{ subjectId: string; seconds: number }>,
  subjects: readonly Subject[],
): SubjectDistributionItem[] {
  const subjectMap = new Map(subjects.map((item) => [item.id, item]));
  let grandTotal = 0;

  for (const entry of subjectTotals) {
    if (entry.seconds > 0) {
      grandTotal += entry.seconds;
    }
  }

  if (grandTotal === 0) {
    return [];
  }

  return subjectTotals
    .filter((entry) => entry.seconds > 0)
    .map((entry) => {
      const subject = subjectMap.get(entry.subjectId);
      return {
        subjectId: entry.subjectId,
        name: subject?.name ?? "Matéria",
        color: subject?.color ?? "#475569",
        seconds: entry.seconds,
        minutes: Math.round(entry.seconds / 60),
        percentage: Math.round((entry.seconds / grandTotal) * 100),
      };
    })
    .sort((a, b) => b.seconds - a.seconds);
}

export function buildWeeklySubjectGoalsFromTotals(
  weekSubjectTotals: ReadonlyArray<{ subjectId: string; seconds: number }>,
  subjects: readonly Subject[],
): WeeklyGoalProgress[] {
  const weekSecondsBySubject = new Map<string, number>();
  for (const entry of weekSubjectTotals) {
    weekSecondsBySubject.set(
      entry.subjectId,
      (weekSecondsBySubject.get(entry.subjectId) ?? 0) + entry.seconds,
    );
  }

  return subjects
    .filter((subject) => !subject.archived && subject.weekly_goal_minutes > 0)
    .map((subject) => {
      const completedMinutes = Math.floor(
        (weekSecondsBySubject.get(subject.id) ?? 0) / 60,
      );
      const rawPercentage = Math.round(
        (completedMinutes / subject.weekly_goal_minutes) * 100,
      );
      return {
        subjectId: subject.id,
        name: subject.name,
        color: subject.color,
        goalMinutes: subject.weekly_goal_minutes,
        completedMinutes,
        percentage: Math.min(100, rawPercentage),
        rawPercentage,
        achieved: completedMinutes >= subject.weekly_goal_minutes,
      };
    })
    .sort((a, b) => b.rawPercentage - a.rawPercentage);
}

export function buildAnnualHeatmapFromTotals(
  dailyTotals: ReadonlyArray<{ dateKey: string; seconds: number }>,
  today: Date,
): AnnualHeatmapData {
  const dailyMap = new Map<string, number>();
  for (const entry of dailyTotals) {
    dailyMap.set(entry.dateKey, (dailyMap.get(entry.dateKey) ?? 0) + entry.seconds);
  }

  const todayKey = getLocalDateKey(today);
  const currentWeekMonday = getStartOfWeekMonday(today);
  const startMonday = addLocalDays(currentWeekMonday, -52 * 7);

  const monthFormatter = new Intl.DateTimeFormat("pt-BR", { month: "short" });
  const weeks: HeatmapDay[][] = [];
  const months: HeatmapMonthLabel[] = [];
  let lastMonthKey = "";
  let totalActiveDays = 0;

  for (let weekIndex = 0; weekIndex <= 52; weekIndex++) {
    const column: HeatmapDay[] = [];
    const weekStartDate = addLocalDays(startMonday, weekIndex * 7);
    const monthKey = `${weekStartDate.getFullYear()}-${weekStartDate.getMonth()}`;
    if (monthKey !== lastMonthKey) {
      const label = monthFormatter.format(weekStartDate).replace(".", "");
      months.push({
        label: label.charAt(0).toUpperCase() + label.slice(1),
        weekIndex,
      });
      lastMonthKey = monthKey;
    }

    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const date = addLocalDays(weekStartDate, dayOffset);
      const dateKey = getLocalDateKey(date);
      const isFuture = dateKey > todayKey;
      const minutes = isFuture
        ? 0
        : Math.floor((dailyMap.get(dateKey) ?? 0) / 60);

      if (!isFuture && minutes > 0) {
        totalActiveDays += 1;
      }

      column.push({
        dateKey,
        minutes,
        level: isFuture ? 0 : getHeatmapLevel(minutes),
        isFuture,
      });
    }

    weeks.push(column);
  }

  return { weeks, months, totalActiveDays };
}
