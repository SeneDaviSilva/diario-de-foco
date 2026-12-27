import { describe, expect, it } from "vitest";
import type { StudySession, Subject, Task } from "@/types/database";
import {
  buildObsidianAllDaysMarkdown,
  buildObsidianDayNote,
} from "./obsidian-exporter";

function makeSession(overrides: Partial<StudySession>): StudySession {
  return {
    id: overrides.id ?? "s-1",
    user_id: "u-1",
    client_id: null,
    subject_id: overrides.subject_id ?? "java",
    task_id: overrides.task_id ?? null,
    session_type: overrides.session_type ?? "pomodoro",
    started_at:
      overrides.started_at ?? new Date(2026, 11, 25, 14, 0).toISOString(),
    ended_at:
      overrides.ended_at ?? new Date(2026, 11, 25, 14, 25).toISOString(),
    duration_seconds: overrides.duration_seconds ?? 1500,
    notes: overrides.notes ?? null,
    difficulties: overrides.difficulties ?? null,
    focus_rating: overrides.focus_rating ?? null,
    deleted_at: null,
    created_at: "",
    updated_at: "",
  };
}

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
    "alg",
    {
      id: "alg",
      user_id: "u-1",
      group_id: null,
      name: 'Algoritmos "Pro"',
      color: "#E5533D",
      icon: "calculator",
      weekly_goal_minutes: 120,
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

describe("obsidian-exporter", () => {
  it("builds a valid Obsidian daily note with YAML frontmatter, callout, and MOC wikilinks", () => {
    const md = buildObsidianDayNote({
      dateKey: "2026-12-25",
      sessions: [
        makeSession({
          id: "1",
          subject_id: "java",
          task_id: "t-1",
          started_at: new Date(2026, 11, 25, 14, 0).toISOString(),
          ended_at: new Date(2026, 11, 25, 14, 25).toISOString(),
          duration_seconds: 1500,
          notes: "Estudei filter e map",
          difficulties: "NullPointer",
          focus_rating: 4,
        }),
        makeSession({
          id: "2",
          subject_id: "alg",
          started_at: new Date(2026, 11, 25, 16, 0).toISOString(),
          ended_at: new Date(2026, 11, 25, 16, 30).toISOString(),
          duration_seconds: 1800,
          focus_rating: 5,
        }),
      ],
      subjectMap: SUBJECT_MAP,
      taskMap: TASK_MAP,
    });

    expect(md).toContain("tipo: diario-estudo");
    expect(md).toContain("data: 2026-12-25");
    expect(md).toContain("minutos_foco: 55");
    expect(md).toContain("sessoes: 2");
    expect(md).toContain("nota_foco: 4.5");
    expect(md).toContain('- "Algoritmos \\"Pro\\""');
    expect(md).toContain("> [!summary] Resumo do dia");
    expect(md).toContain("[[_Java_MOC|Java]]");
    expect(md).toContain("- **Tarefa:** Streams e Lambdas");
    expect(md).toContain("- **Dificuldades:** NullPointer");
  });

  it("omits nota_foco when no session is rated", () => {
    const md = buildObsidianDayNote({
      dateKey: "2026-12-25",
      sessions: [makeSession({ focus_rating: null })],
      subjectMap: SUBJECT_MAP,
      taskMap: TASK_MAP,
    });

    expect(md).not.toContain("nota_foco:");
  });

  it("builds a consolidated multi-day markdown export", () => {
    const md = buildObsidianAllDaysMarkdown({
      exportedAt: "2026-12-25T18:00:00.000Z",
      sessions: [
        makeSession({
          id: "1",
          started_at: new Date(2026, 11, 25, 10, 0).toISOString(),
          ended_at: new Date(2026, 11, 25, 10, 25).toISOString(),
        }),
        makeSession({
          id: "2",
          started_at: new Date(2026, 11, 24, 15, 0).toISOString(),
          ended_at: new Date(2026, 11, 24, 15, 25).toISOString(),
        }),
      ],
      subjectMap: SUBJECT_MAP,
      taskMap: TASK_MAP,
    });

    expect(md).toContain("# Histórico Completo — Diário de Foco");
    expect(md).toContain("## 2026-12-25");
    expect(md).toContain("## 2026-12-24");
  });
});
