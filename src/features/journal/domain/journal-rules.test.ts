import { describe, expect, it } from "vitest";
import type { StudySession, Subject, Task } from "@/types/database";
import {
  buildSessionTimestamps,
  extractLocalDateAndTime,
  filterSessions,
  formatDayGroupLabel,
  getSessionTypeLabel,
  groupSessionsByLocalDay,
} from "./journal-rules";

function makeSession(overrides: Partial<StudySession>): StudySession {
  return {
    id: overrides.id ?? "sess-1",
    user_id: "u-1",
    client_id: null,
    subject_id: overrides.subject_id ?? "java",
    task_id: overrides.task_id ?? null,
    session_type: overrides.session_type ?? "pomodoro",
    started_at: overrides.started_at ?? new Date(2026, 11, 24, 14, 0).toISOString(),
    ended_at: overrides.ended_at ?? new Date(2026, 11, 24, 14, 25).toISOString(),
    duration_seconds: overrides.duration_seconds ?? 1500,
    notes: overrides.notes ?? null,
    difficulties: overrides.difficulties ?? null,
    focus_rating: overrides.focus_rating ?? null,
    deleted_at: null,
    created_at: overrides.created_at ?? new Date(2026, 11, 24, 14, 25).toISOString(),
    updated_at: overrides.updated_at ?? new Date(2026, 11, 24, 14, 25).toISOString(),
  };
}

const TODAY = new Date(2026, 11, 24, 18, 0); // Quinta-feira, 24/12/2026

const SUBJECT_MAP = new Map<string, Subject>([
  [
    "java",
    {
      id: "java",
      user_id: "u-1",
      group_id: null,
      name: "Java",
      color: "#475569",
      icon: "code",
      weekly_goal_minutes: 240,
      position: 0,
      archived: false,
      created_at: "",
      updated_at: "",
    },
  ],
  [
    "math",
    {
      id: "math",
      user_id: "u-1",
      group_id: null,
      name: "Matemática",
      color: "#E5533D",
      icon: "calculator",
      weekly_goal_minutes: 180,
      position: 0,
      archived: false,
      created_at: "",
      updated_at: "",
    },
  ],
]);

const TASK_MAP = new Map<string, Task>([
  [
    "t-1",
    {
      id: "t-1",
      user_id: "u-1",
      subject_id: "java",
      title: "Streams e Lambdas",
      description: null,
      priority: "medium",
      status: "in_progress",
      due_date: null,
      estimated_pomodoros: 2,
      position: 0,
      completed_at: null,
      deleted_at: null,
      created_at: "",
      updated_at: "",
    },
  ],
]);

describe("journal-rules timestamps and labels", () => {
  it("builds local timestamps and extracts date/time back consistently", () => {
    const built = buildSessionTimestamps("2026-12-24", "14:30", 45);
    expect(built.durationSeconds).toBe(2700);
    expect(extractLocalDateAndTime(built.startedAtIso)).toEqual({
      dateKey: "2026-12-24",
      timeValue: "14:30",
    });
    expect(extractLocalDateAndTime(built.endedAtIso)).toEqual({
      dateKey: "2026-12-24",
      timeValue: "15:15",
    });
  });

  it("formats day group labels with Hoje, Ontem, and regular dates", () => {
    expect(formatDayGroupLabel("2026-12-24", TODAY)).toMatch(/^Hoje · /);
    expect(formatDayGroupLabel("2026-12-23", TODAY)).toMatch(/^Ontem · /);
    expect(formatDayGroupLabel("2026-12-21", TODAY)).not.toMatch(/Hoje|Ontem/);
  });

  it("returns Portuguese labels for session types", () => {
    expect(getSessionTypeLabel("pomodoro")).toBe("Pomodoro");
    expect(getSessionTypeLabel("stopwatch")).toBe("Cronômetro");
    expect(getSessionTypeLabel("manual")).toBe("Manual");
  });
});

describe("groupSessionsByLocalDay", () => {
  it("groups sessions by local day, sorts newest first, and sums durations", () => {
    const groups = groupSessionsByLocalDay(
      [
        makeSession({
          id: "a",
          started_at: new Date(2026, 11, 24, 9, 0).toISOString(),
          duration_seconds: 1500,
        }),
        makeSession({
          id: "b",
          started_at: new Date(2026, 11, 24, 15, 0).toISOString(),
          duration_seconds: 1800,
        }),
        makeSession({
          id: "c",
          started_at: new Date(2026, 11, 23, 20, 0).toISOString(),
          duration_seconds: 1200,
        }),
      ],
      TODAY,
    );

    expect(groups).toHaveLength(2);
    expect(groups[0]?.dateKey).toBe("2026-12-24");
    expect(groups[0]?.totalSeconds).toBe(3300);
    expect(groups[0]?.sessions.map((s) => s.id)).toEqual(["b", "a"]);
    expect(groups[1]?.dateKey).toBe("2026-12-23");
    expect(groups[1]?.totalSeconds).toBe(1200);
  });
});

describe("filterSessions", () => {
  const sessions = [
    makeSession({
      id: "1",
      subject_id: "java",
      task_id: "t-1",
      started_at: new Date(2026, 11, 24, 10, 0).toISOString(),
      notes: "Prática de filtragem com Streams",
      difficulties: "Entender Collectors",
      focus_rating: 5,
    }),
    makeSession({
      id: "2",
      subject_id: "math",
      started_at: new Date(2026, 11, 21, 16, 0).toISOString(), // Segunda desta semana
      notes: "Revisão de integrais",
      focus_rating: 3,
    }),
    makeSession({
      id: "3",
      subject_id: "math",
      started_at: new Date(2026, 11, 10, 16, 0).toISOString(), // Mesmo mês, semana passada
      notes: "Limites",
      focus_rating: null,
    }),
    makeSession({
      id: "4",
      subject_id: "java",
      started_at: new Date(2026, 10, 28, 16, 0).toISOString(), // Mês passado (últimos 30 dias)
      notes: "Orientação a objetos",
      focus_rating: 4,
    }),
  ];

  it("filters by subject, period, rating, and accent-insensitive query", () => {
    expect(
      filterSessions(
        sessions,
        { subjectId: "all", period: "today", rating: "all", query: "" },
        SUBJECT_MAP,
        TASK_MAP,
        TODAY,
      ).map((s) => s.id),
    ).toEqual(["1"]);

    expect(
      filterSessions(
        sessions,
        { subjectId: "all", period: "week", rating: "all", query: "" },
        SUBJECT_MAP,
        TASK_MAP,
        TODAY,
      ).map((s) => s.id),
    ).toEqual(["1", "2"]);

    expect(
      filterSessions(
        sessions,
        { subjectId: "all", period: "month", rating: "unrated", query: "" },
        SUBJECT_MAP,
        TASK_MAP,
        TODAY,
      ).map((s) => s.id),
    ).toEqual(["3"]);

    expect(
      filterSessions(
        sessions,
        { subjectId: "all", period: "last_30_days", rating: "4_plus", query: "" },
        SUBJECT_MAP,
        TASK_MAP,
        TODAY,
      ).map((s) => s.id),
    ).toEqual(["1", "4"]);

    expect(
      filterSessions(
        sessions,
        { subjectId: "all", period: "all", rating: "all", query: "revisao" },
        SUBJECT_MAP,
        TASK_MAP,
        TODAY,
      ).map((s) => s.id),
    ).toEqual(["2"]);

    expect(
      filterSessions(
        sessions,
        { subjectId: "all", period: "all", rating: "all", query: "lambdas" },
        SUBJECT_MAP,
        TASK_MAP,
        TODAY,
      ).map((s) => s.id),
    ).toEqual(["1"]);
  });
});
