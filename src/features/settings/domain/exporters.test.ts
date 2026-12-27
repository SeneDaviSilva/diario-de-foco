import { describe, expect, it } from "vitest";
import type { StudySession, Subject, Task } from "@/types/database";
import {
  buildBackupJson,
  buildSessionsCsv,
  escapeCsvField,
} from "./exporters";

describe("escapeCsvField", () => {
  it("wraps fields containing commas, quotes, or newlines according to RFC 4180", () => {
    expect(escapeCsvField("simples")).toBe("simples");
    expect(escapeCsvField("a, b")).toBe('"a, b"');
    expect(escapeCsvField('disse "oi"')).toBe('"disse ""oi"""');
    expect(escapeCsvField("linha 1\nlinha 2")).toBe('"linha 1\nlinha 2"');
  });
});

describe("buildSessionsCsv and buildBackupJson", () => {
  const subject: Subject = {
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
  };
  const task: Task = {
    id: "t-1",
    user_id: "u-1",
    subject_id: "java",
    title: "Streams, Lambdas",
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
  };
  const session: StudySession = {
    id: "s-1",
    user_id: "u-1",
    client_id: null,
    subject_id: "java",
    task_id: "t-1",
    session_type: "pomodoro",
    started_at: new Date(2026, 11, 24, 14, 0).toISOString(),
    ended_at: new Date(2026, 11, 24, 14, 25).toISOString(),
    duration_seconds: 1500,
    notes: 'Estudei "map" e filter',
    difficulties: null,
    focus_rating: 5,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  };

  it("generates UTF-8 BOM CSV with escaped values", () => {
    const csv = buildSessionsCsv(
      [session],
      new Map([[subject.id, subject]]),
      new Map([[task.id, task]]),
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Data,Início,Fim,Duração (min),Tipo,Matéria,Tarefa");
    expect(csv).toContain('"Streams, Lambdas"');
    expect(csv).toContain('"Estudei ""map"" e filter"');
    expect(csv).toContain("Pomodoro");
  });

  it("generates valid backup JSON containing all collections", () => {
    const json = buildBackupJson({
      exportedAt: "2026-12-24T17:00:00.000Z",
      settings: null,
      subjects: [subject],
      tasks: [task],
      sessions: [session],
    });

    const parsed = JSON.parse(json) as {
      subjects: Subject[];
      tasks: Task[];
      sessions: StudySession[];
    };
    expect(parsed.subjects).toHaveLength(1);
    expect(parsed.tasks).toHaveLength(1);
    expect(parsed.sessions).toHaveLength(1);
  });
});
