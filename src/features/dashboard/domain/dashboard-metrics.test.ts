import { describe, expect, it } from "vitest";
import type { StudySession, Subject, Task } from "@/types/database";
import {
  buildAnnualHeatmap,
  buildAnnualHeatmapFromTotals,
  buildDailyHoursSeries,
  buildDailyHoursSeriesFromTotals,
  buildSubjectDistribution,
  buildSubjectDistributionFromTotals,
  buildTaskSummary,
  buildWeeklySubjectGoals,
  buildWeeklySubjectGoalsFromTotals,
  calculatePeriodTotals,
  calculateStreak,
} from "./dashboard-metrics";

function makeSession(
  id: string,
  subjectId: string,
  year: number,
  monthZeroBased: number,
  day: number,
  hour: number,
  minutes: number,
): StudySession {
  const start = new Date(year, monthZeroBased, day, hour, 0);
  const end = new Date(start.getTime() + minutes * 60_000);
  return {
    id,
    user_id: "u-1",
    client_id: null,
    subject_id: subjectId,
    task_id: null,
    session_type: "pomodoro",
    started_at: start.toISOString(),
    ended_at: end.toISOString(),
    duration_seconds: minutes * 60,
    notes: null,
    difficulties: null,
    focus_rating: null,
    deleted_at: null,
    created_at: end.toISOString(),
    updated_at: end.toISOString(),
  };
}

function makeSubject(
  id: string,
  name: string,
  color: string,
  weeklyGoalMinutes: number,
  archived = false,
): Subject {
  return {
    id,
    user_id: "u-1",
    group_id: null,
    name,
    color,
    icon: "book-open",
    weekly_goal_minutes: weeklyGoalMinutes,
    position: 0,
    archived,
    created_at: "",
    updated_at: "",
  };
}

function makeTask(
  id: string,
  status: Task["status"],
  dueDate: string | null,
): Task {
  return {
    id,
    user_id: "u-1",
    subject_id: "java",
    title: `Task ${id}`,
    description: null,
    priority: "medium",
    status,
    due_date: dueDate,
    estimated_pomodoros: 2,
    position: 0,
    completed_at: status === "completed" ? "2026-12-20T12:00:00.000Z" : null,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  };
}

// Quinta-feira, 24/12/2026 (semana seg 21/12 a dom 27/12)
const TODAY = new Date(2026, 11, 24, 15, 0);

describe("calculateStreak", () => {
  it("returns zeros when there are no sessions", () => {
    expect(calculateStreak([], TODAY)).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      studiedToday: false,
    });
  });

  it("counts consecutive days ending today and deduplicates multiple sessions per day", () => {
    const sessions = [
      makeSession("1", "java", 2026, 11, 22, 9, 25),
      makeSession("2", "java", 2026, 11, 23, 10, 25),
      makeSession("3", "java", 2026, 11, 23, 18, 30),
      makeSession("4", "java", 2026, 11, 24, 8, 25),
    ];

    expect(calculateStreak(sessions, TODAY)).toEqual({
      currentStreak: 3,
      longestStreak: 3,
      studiedToday: true,
    });
  });

  it("keeps streak active when studied yesterday but not yet today", () => {
    const sessions = [
      makeSession("1", "java", 2026, 11, 22, 9, 25),
      makeSession("2", "java", 2026, 11, 23, 10, 25),
    ];

    expect(calculateStreak(sessions, TODAY)).toEqual({
      currentStreak: 2,
      longestStreak: 2,
      studiedToday: false,
    });
  });

  it("resets current streak after a gap while preserving longestStreak", () => {
    const sessions = [
      makeSession("1", "java", 2026, 11, 10, 9, 25),
      makeSession("2", "java", 2026, 11, 11, 9, 25),
      makeSession("3", "java", 2026, 11, 12, 9, 25),
      makeSession("4", "java", 2026, 11, 13, 9, 25),
      makeSession("5", "java", 2026, 11, 21, 9, 25),
    ];

    expect(calculateStreak(sessions, TODAY)).toEqual({
      currentStreak: 0,
      longestStreak: 4,
      studiedToday: false,
    });
  });
});

describe("calculatePeriodTotals", () => {
  it("computes today, Monday-Sunday week, and month totals accurately", () => {
    const sessions = [
      makeSession("today", "java", 2026, 11, 24, 9, 60),
      makeSession("monday", "java", 2026, 11, 21, 9, 30),
      makeSession("prevSunday", "java", 2026, 11, 20, 22, 45), // Semana anterior, mesmo mês
      makeSession("prevMonth", "java", 2026, 10, 29, 10, 120),
    ];

    expect(calculatePeriodTotals(sessions, TODAY)).toEqual({
      todaySeconds: 60 * 60,
      weekSeconds: 90 * 60,
      monthSeconds: 135 * 60,
      totalSeconds: 255 * 60,
    });
  });
});

describe("buildDailyHoursSeries", () => {
  it("returns 7 consecutive days ending today with zeros filled", () => {
    const sessions = [
      makeSession("1", "java", 2026, 11, 24, 9, 90),
      makeSession("2", "java", 2026, 11, 18, 9, 30),
    ];

    const series = buildDailyHoursSeries(sessions, 7, TODAY);
    expect(series).toHaveLength(7);
    expect(series[0]?.dateKey).toBe("2026-12-18");
    expect(series[0]?.minutes).toBe(30);
    expect(series[3]?.minutes).toBe(0);
    expect(series[6]?.dateKey).toBe("2026-12-24");
    expect(series[6]?.hours).toBe(1.5);
  });
});

describe("buildSubjectDistribution and buildWeeklySubjectGoals", () => {
  const subjects = [
    makeSubject("java", "Java", "#475569", 120),
    makeSubject("math", "Matemática", "#E5533D", 60),
    makeSubject("old", "Antiga", "#2F9E7A", 60, true),
    makeSubject("nogoal", "Leitura", "#8B5CF6", 0),
  ];

  const sessions = [
    makeSession("1", "java", 2026, 11, 24, 9, 90),
    makeSession("2", "math", 2026, 11, 22, 9, 30),
    makeSession("3", "old", 2026, 11, 15, 9, 60),
  ];

  it("calculates subject percentages for the selected period", () => {
    const week = buildSubjectDistribution(sessions, subjects, "week", TODAY);
    expect(week.map((item) => item.subjectId)).toEqual(["java", "math"]);
    expect(week[0]?.percentage).toBe(75);
    expect(week[1]?.percentage).toBe(25);
  });

  it("includes only active subjects with weekly goal > 0", () => {
    const goals = buildWeeklySubjectGoals(sessions, subjects, TODAY);
    expect(goals.map((g) => g.subjectId)).toEqual(["java", "math"]);
    expect(goals[0]?.rawPercentage).toBe(75);
    expect(goals[1]?.completedMinutes).toBe(30);
    expect(goals[1]?.achieved).toBe(false);
  });
});

describe("buildAnnualHeatmap", () => {
  it("builds 53 weeks starting on Monday, marks future days, and assigns levels 0-4", () => {
    const sessions = [
      makeSession("1", "java", 2026, 11, 24, 9, 130), // level 4
      makeSession("2", "java", 2026, 11, 23, 9, 70), // level 3
      makeSession("3", "java", 2026, 11, 22, 9, 40), // level 2
      makeSession("4", "java", 2026, 11, 21, 9, 15), // level 1
    ];

    const heatmap = buildAnnualHeatmap(sessions, TODAY);
    expect(heatmap.weeks).toHaveLength(53);
    expect(heatmap.totalActiveDays).toBe(4);

    const lastWeek = heatmap.weeks[52];
    expect(lastWeek[0]?.dateKey).toBe("2026-12-21"); // Segunda
    expect(lastWeek[0]?.level).toBe(1);
    expect(lastWeek[1]?.level).toBe(2);
    expect(lastWeek[2]?.level).toBe(3);
    expect(lastWeek[3]?.level).toBe(4);
    expect(lastWeek[4]?.isFuture).toBe(true); // Sexta 25/12
  });
});

describe("buildTaskSummary", () => {
  it("summarizes counts, overdue tasks, and upcoming tasks within 14 days", () => {
    const summary = buildTaskSummary(
      [
        makeTask("1", "completed", "2026-12-20"),
        makeTask("2", "pending", "2026-12-22"), // Atrasada
        makeTask("3", "in_progress", "2026-12-26"), // Próxima
        makeTask("4", "pending", "2027-02-01"), // Além de 14 dias
      ],
      TODAY,
    );

    expect(summary.completedCount).toBe(1);
    expect(summary.inProgressCount).toBe(1);
    expect(summary.pendingCount).toBe(2);
    expect(summary.completionRate).toBe(25);
    expect(summary.overdueTasks.map((t) => t.id)).toEqual(["2"]);
    expect(summary.upcomingTasks.map((t) => t.id)).toEqual(["3"]);
  });
});

describe("SQL aggregate helpers (*FromTotals)", () => {
  it("builds daily series, subject distribution, weekly goals, and heatmap from aggregated totals", () => {
    const subjects = [
      makeSubject("java", "Java", "#475569", 120),
      makeSubject("math", "Matemática", "#E5533D", 60),
      makeSubject("old", "Antiga", "#2F9E7A", 60, true),
    ];

    const dailyTotals = [
      { dateKey: "2026-12-24", seconds: 90 * 60 },
      { dateKey: "2026-12-23", seconds: 70 * 60 },
      { dateKey: "2026-12-22", seconds: 40 * 60 },
      { dateKey: "2026-12-21", seconds: 15 * 60 },
    ];

    const series = buildDailyHoursSeriesFromTotals(dailyTotals, 7, TODAY);
    expect(series).toHaveLength(7);
    expect(series[6]?.dateKey).toBe("2026-12-24");
    expect(series[6]?.hours).toBe(1.5);

    const distribution = buildSubjectDistributionFromTotals(
      [
        { subjectId: "java", seconds: 90 * 60 },
        { subjectId: "math", seconds: 30 * 60 },
      ],
      subjects,
    );
    expect(distribution.map((item) => item.subjectId)).toEqual(["java", "math"]);
    expect(distribution[0]?.percentage).toBe(75);
    expect(distribution[1]?.percentage).toBe(25);

    const goals = buildWeeklySubjectGoalsFromTotals(
      [
        { subjectId: "java", seconds: 90 * 60 },
        { subjectId: "math", seconds: 30 * 60 },
        { subjectId: "old", seconds: 120 * 60 },
      ],
      subjects,
    );
    expect(goals.map((g) => g.subjectId)).toEqual(["java", "math"]);
    expect(goals[0]?.rawPercentage).toBe(75);
    expect(goals[1]?.achieved).toBe(false);

    const heatmap = buildAnnualHeatmapFromTotals(dailyTotals, TODAY);
    expect(heatmap.weeks).toHaveLength(53);
    expect(heatmap.totalActiveDays).toBe(4);
    expect(heatmap.weeks[52]?.[0]?.dateKey).toBe("2026-12-21");
    expect(heatmap.weeks[52]?.[0]?.level).toBe(1);
    expect(heatmap.weeks[52]?.[3]?.level).toBe(3);
  });
});
