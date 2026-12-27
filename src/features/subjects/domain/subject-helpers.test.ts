import { describe, expect, it } from "vitest";
import type { Subject, SubjectGroup } from "@/types/database";
import { subjectFormSchema, subjectGroupFormSchema } from "../schemas";
import {
  formatWeeklyGoal,
  groupSubjectsByGroup,
  hoursToMinutes,
  minutesToHours,
  sortSubjectGroups,
  sortSubjects,
} from "./subject-helpers";

function makeSubject(overrides: Partial<Subject>): Subject {
  return {
    id: overrides.id ?? "s-1",
    user_id: "u-1",
    group_id: overrides.group_id ?? null,
    name: overrides.name ?? "Matéria",
    color: overrides.color ?? "#E5533D",
    icon: overrides.icon ?? "book-open",
    weekly_goal_minutes: overrides.weekly_goal_minutes ?? 120,
    archived: overrides.archived ?? false,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
  };
}

function makeGroup(overrides: Partial<SubjectGroup>): SubjectGroup {
  return {
    id: overrides.id ?? "g-1",
    user_id: "u-1",
    name: overrides.name ?? "Grupo",
    position: overrides.position ?? 0,
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
  };
}

describe("subject-helpers", () => {
  it("converts hours to minutes and back", () => {
    expect(hoursToMinutes(2.5)).toBe(150);
    expect(hoursToMinutes(0)).toBe(0);
    expect(hoursToMinutes(-3)).toBe(0);
    expect(minutesToHours(150)).toBe(2.5);
    expect(minutesToHours(0)).toBe(0);
  });

  it("formats weekly goals nicely", () => {
    expect(formatWeeklyGoal(0)).toBe("Sem meta semanal");
    expect(formatWeeklyGoal(120)).toBe("2h / semana");
    expect(formatWeeklyGoal(150)).toBe("2h 30min / semana");
    expect(formatWeeklyGoal(45)).toBe("45 min / semana");
  });

  it("sorts active subjects before archived and alphabetically in pt-BR", () => {
    const result = sortSubjects([
      makeSubject({ id: "1", name: "Química", archived: true }),
      makeSubject({ id: "2", name: "Física", archived: false }),
      makeSubject({ id: "3", name: "Álgebra", archived: false }),
      makeSubject({ id: "4", name: "Biologia", archived: true }),
    ]);

    expect(result.map((item) => item.id)).toEqual(["3", "2", "4", "1"]);
  });

  it("sorts subject groups by position and then name in pt-BR", () => {
    const result = sortSubjectGroups([
      makeGroup({ id: "g3", name: "Idiomas", position: 1 }),
      makeGroup({ id: "g2", name: "Faculdade", position: 0 }),
      makeGroup({ id: "g1", name: "Artes", position: 0 }),
    ]);

    expect(result.map((item) => item.id)).toEqual(["g1", "g2", "g3"]);
  });

  it("groups subjects by group, sums weekly goals, keeps empty groups, and handles orphaned group_ids", () => {
    const groups = [
      makeGroup({ id: "dev", name: "Programação", position: 0 }),
      makeGroup({ id: "empty", name: "Idiomas", position: 1 }),
    ];

    const subjects = [
      makeSubject({
        id: "java",
        name: "Java",
        group_id: "dev",
        weekly_goal_minutes: 180,
      }),
      makeSubject({
        id: "py",
        name: "Python",
        group_id: "dev",
        weekly_goal_minutes: 120,
      }),
      makeSubject({
        id: "loose",
        name: "Leitura",
        group_id: null,
      }),
      makeSubject({
        id: "orphan",
        name: "Cálculo",
        group_id: "deleted-group",
      }),
    ];

    const result = groupSubjectsByGroup(subjects, groups);

    expect(result.grouped).toHaveLength(2);
    expect(result.grouped[0]?.group.id).toBe("dev");
    expect(result.grouped[0]?.subjects.map((s) => s.id)).toEqual(["java", "py"]);
    expect(result.grouped[0]?.totalWeeklyGoalMinutes).toBe(300);

    expect(result.grouped[1]?.group.id).toBe("empty");
    expect(result.grouped[1]?.subjects).toEqual([]);
    expect(result.grouped[1]?.totalWeeklyGoalMinutes).toBe(0);

    expect(result.ungrouped.map((s) => s.id)).toEqual(["orphan", "loose"]);
  });
});

describe("subjectFormSchema and subjectGroupFormSchema", () => {
  it("accepts valid subject payload with optional groupId", () => {
    expect(
      subjectFormSchema.safeParse({
        name: "Cálculo I",
        groupId: "",
        color: "#E5533D",
        icon: "calculator",
        weeklyGoalHours: 4.5,
      }).success,
    ).toBe(true);
  });

  it("rejects empty name, invalid color, and out-of-range goal", () => {
    expect(
      subjectFormSchema.safeParse({
        name: "   ",
        groupId: "",
        color: "red",
        icon: "book-open",
        weeklyGoalHours: 200,
      }).success,
    ).toBe(false);
  });

  it("validates subject group names", () => {
    expect(subjectGroupFormSchema.safeParse({ name: "Programação" }).success).toBe(true);
    expect(subjectGroupFormSchema.safeParse({ name: "   " }).success).toBe(false);
  });
});
