import { describe, expect, it } from "vitest";
import type { Subject, SubjectGroup } from "@/types/database";
import { subjectFormSchema, subjectGroupFormSchema } from "../schemas";
import {
  computeGroupMove,
  computeSubjectMove,
  filterSubjects,
  formatWeeklyGoal,
  groupSubjectsByGroup,
  hoursToMinutes,
  isSubjectSortOption,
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
    position: overrides.position ?? 0,
    archived: overrides.archived ?? false,
    created_at: overrides.created_at ?? "2026-12-01T10:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-12-01T10:00:00.000Z",
  };
}

function makeGroup(overrides: Partial<SubjectGroup>): SubjectGroup {
  return {
    id: overrides.id ?? "g-1",
    user_id: "u-1",
    name: overrides.name ?? "Grupo",
    position: overrides.position ?? 0,
    created_at: overrides.created_at ?? "2026-12-01T10:00:00.000Z",
    updated_at: overrides.updated_at ?? "2026-12-01T10:00:00.000Z",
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

  it("validates sort option strings", () => {
    expect(isSubjectSortOption("custom")).toBe(true);
    expect(isSubjectSortOption("alpha_asc")).toBe(true);
    expect(isSubjectSortOption("created_desc")).toBe(true);
    expect(isSubjectSortOption("invalid")).toBe(false);
  });

  it("sorts active subjects before archived and respects all sort options including natural numeric order", () => {
    const items = [
      makeSubject({
        id: "arch",
        name: "1. Arquivada",
        archived: true,
        position: 0,
        weekly_goal_minutes: 600,
        created_at: "2026-12-10T10:00:00.000Z",
      }),
      makeSubject({
        id: "m10",
        name: "10. Avançado",
        position: 0,
        weekly_goal_minutes: 180,
        created_at: "2026-12-02T10:00:00.000Z",
      }),
      makeSubject({
        id: "m2",
        name: "2. Médio",
        position: 2,
        weekly_goal_minutes: 300,
        created_at: "2026-12-05T10:00:00.000Z",
      }),
      makeSubject({
        id: "m1",
        name: "1. Base",
        position: 1,
        weekly_goal_minutes: 60,
        created_at: "2026-12-01T10:00:00.000Z",
      }),
    ];

    expect(sortSubjects(items, "custom").map((s) => s.id)).toEqual([
      "m10",
      "m1",
      "m2",
      "arch",
    ]);
    expect(sortSubjects(items, "alpha_asc").map((s) => s.id)).toEqual([
      "m1",
      "m2",
      "m10",
      "arch",
    ]);
    expect(sortSubjects(items, "alpha_desc").map((s) => s.id)).toEqual([
      "m10",
      "m2",
      "m1",
      "arch",
    ]);
    expect(sortSubjects(items, "created_desc").map((s) => s.id)).toEqual([
      "m2",
      "m10",
      "m1",
      "arch",
    ]);
    expect(sortSubjects(items, "created_asc").map((s) => s.id)).toEqual([
      "m1",
      "m10",
      "m2",
      "arch",
    ]);
    expect(sortSubjects(items, "goal_desc").map((s) => s.id)).toEqual([
      "m2",
      "m10",
      "m1",
      "arch",
    ]);
    expect(sortSubjects(items, "goal_asc").map((s) => s.id)).toEqual([
      "m1",
      "m10",
      "m2",
      "arch",
    ]);
  });

  it("sorts subject groups by custom position, natural alphabetical/numeric, and created date", () => {
    const groups = [
      makeGroup({
        id: "g10",
        name: "10. Extras",
        position: 0,
        created_at: "2026-12-03T10:00:00.000Z",
      }),
      makeGroup({
        id: "g2",
        name: "2. Front-End",
        position: 1,
        created_at: "2026-12-05T10:00:00.000Z",
      }),
      makeGroup({
        id: "g1",
        name: "1. Back-End",
        position: 2,
        created_at: "2026-12-01T10:00:00.000Z",
      }),
    ];

    expect(sortSubjectGroups(groups, "custom").map((g) => g.id)).toEqual([
      "g10",
      "g2",
      "g1",
    ]);
    expect(sortSubjectGroups(groups, "alpha_asc").map((g) => g.id)).toEqual([
      "g1",
      "g2",
      "g10",
    ]);
    expect(sortSubjectGroups(groups, "alpha_desc").map((g) => g.id)).toEqual([
      "g10",
      "g2",
      "g1",
    ]);
    expect(sortSubjectGroups(groups, "created_desc").map((g) => g.id)).toEqual([
      "g2",
      "g10",
      "g1",
    ]);
    expect(sortSubjectGroups(groups, "created_asc").map((g) => g.id)).toEqual([
      "g1",
      "g10",
      "g2",
    ]);
  });

  it("filters subjects by accent-insensitive search (name or group) and group filter", () => {
    const groups = [
      makeGroup({ id: "back", name: "Programação Back-End" }),
      makeGroup({ id: "lang", name: "Idiomas" }),
    ];
    const subjects = [
      makeSubject({ id: "java", name: "Java", group_id: "back" }),
      makeSubject({ id: "ing", name: "Inglês", group_id: "lang" }),
      makeSubject({ id: "calc", name: "Cálculo I", group_id: null }),
      makeSubject({ id: "orph", name: "Lógica", group_id: "missing-group" }),
    ];

    expect(
      filterSubjects(subjects, groups, { search: "", groupFilter: "all" }).map(
        (s) => s.id,
      ),
    ).toEqual(["java", "ing", "calc", "orph"]);

    expect(
      filterSubjects(subjects, groups, {
        search: "",
        groupFilter: "ungrouped",
      }).map((s) => s.id),
    ).toEqual(["calc", "orph"]);

    expect(
      filterSubjects(subjects, groups, { search: "", groupFilter: "back" }).map(
        (s) => s.id,
      ),
    ).toEqual(["java"]);

    expect(
      filterSubjects(subjects, groups, {
        search: "programacao",
        groupFilter: "all",
      }).map((s) => s.id),
    ).toEqual(["java"]);

    expect(
      filterSubjects(subjects, groups, {
        search: "calculo",
        groupFilter: "all",
      }).map((s) => s.id),
    ).toEqual(["calc"]);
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
        position: 1,
      }),
      makeSubject({
        id: "py",
        name: "Python",
        group_id: "dev",
        weekly_goal_minutes: 120,
        position: 0,
      }),
      makeSubject({
        id: "loose",
        name: "Leitura",
        group_id: null,
        position: 1,
      }),
      makeSubject({
        id: "orphan",
        name: "Cálculo",
        group_id: "deleted-group",
        position: 0,
      }),
    ];

    const result = groupSubjectsByGroup(subjects, groups);

    expect(result.grouped).toHaveLength(2);
    expect(result.grouped[0]?.group.id).toBe("dev");
    expect(result.grouped[0]?.subjects.map((s) => s.id)).toEqual(["py", "java"]);
    expect(result.grouped[0]?.totalWeeklyGoalMinutes).toBe(300);

    expect(result.grouped[1]?.group.id).toBe("empty");
    expect(result.grouped[1]?.subjects).toEqual([]);
    expect(result.grouped[1]?.totalWeeklyGoalMinutes).toBe(0);

    expect(result.ungrouped.map((s) => s.id)).toEqual(["orphan", "loose"]);
  });

  it("computes same-group reorder, cross-group move, move to ungrouped, and no-op moves", () => {
    const validGroupIds = new Set(["g1", "g2"]);
    const baseSubjects = [
      makeSubject({ id: "a", name: "A", group_id: "g1", position: 0 }),
      makeSubject({ id: "b", name: "B", group_id: "g1", position: 1 }),
      makeSubject({ id: "c", name: "C", group_id: "g1", position: 2 }),
      makeSubject({ id: "d", name: "D", group_id: "g2", position: 0 }),
      makeSubject({ id: "e", name: "E", group_id: null, position: 0 }),
    ];

    // Reorder within same group: move C before A
    const reordered = computeSubjectMove(baseSubjects, validGroupIds, "c", "g1", "a");
    expect(reordered.movedAcrossGroups).toBe(false);
    expect(
      sortSubjects(
        reordered.nextSubjects.filter((s) => s.group_id === "g1"),
        "custom",
      ).map((s) => s.id),
    ).toEqual(["c", "a", "b"]);
    expect(reordered.updates).toHaveLength(3);

    // Move across groups at specific index: move B before D in g2
    const crossInsert = computeSubjectMove(baseSubjects, validGroupIds, "b", "g2", "d");
    expect(crossInsert.movedAcrossGroups).toBe(true);
    expect(
      sortSubjects(
        crossInsert.nextSubjects.filter((s) => s.group_id === "g1"),
        "custom",
      ).map((s) => s.id),
    ).toEqual(["a", "c"]);
    expect(
      sortSubjects(
        crossInsert.nextSubjects.filter((s) => s.group_id === "g2"),
        "custom",
      ).map((s) => s.id),
    ).toEqual(["b", "d"]);

    // Append across groups: move A to end of g2
    const crossAppend = computeSubjectMove(baseSubjects, validGroupIds, "a", "g2", null);
    expect(crossAppend.movedAcrossGroups).toBe(true);
    expect(
      sortSubjects(
        crossAppend.nextSubjects.filter((s) => s.group_id === "g2"),
        "custom",
      ).map((s) => s.id),
    ).toEqual(["d", "a"]);

    // Move to ungrouped
    const toUngrouped = computeSubjectMove(baseSubjects, validGroupIds, "a", null, null);
    expect(toUngrouped.movedAcrossGroups).toBe(true);
    expect(
      sortSubjects(
        toUngrouped.nextSubjects.filter((s) => s.group_id === null),
        "custom",
      ).map((s) => s.id),
    ).toEqual(["e", "a"]);

    // No-op move (already at same position)
    const noop = computeSubjectMove(baseSubjects, validGroupIds, "d", "g2", null);
    expect(noop.updates).toEqual([]);
    expect(noop.movedAcrossGroups).toBe(false);
  });

  it("computes group moves up, down, and respects boundaries", () => {
    const groups = [
      makeGroup({ id: "g1", name: "G1", position: 0 }),
      makeGroup({ id: "g2", name: "G2", position: 1 }),
      makeGroup({ id: "g3", name: "G3", position: 2 }),
    ];

    expect(computeGroupMove(groups, "g1", "up").updates).toEqual([]);
    expect(computeGroupMove(groups, "g3", "down").updates).toEqual([]);

    const movedUp = computeGroupMove(groups, "g3", "up");
    expect(movedUp.nextGroups.map((g) => g.id)).toEqual(["g1", "g3", "g2"]);
    expect(movedUp.updates).toEqual([
      { id: "g3", position: 1 },
      { id: "g2", position: 2 },
    ]);

    const movedDown = computeGroupMove(groups, "g1", "down");
    expect(movedDown.nextGroups.map((g) => g.id)).toEqual(["g2", "g1", "g3"]);
    expect(movedDown.updates).toEqual([
      { id: "g2", position: 0 },
      { id: "g1", position: 1 },
    ]);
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
