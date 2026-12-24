import { describe, expect, it } from "vitest";
import type { Subject } from "@/types/database";
import { subjectFormSchema } from "../schemas";
import {
  formatWeeklyGoal,
  hoursToMinutes,
  minutesToHours,
  sortSubjects,
} from "./subject-helpers";

function makeSubject(overrides: Partial<Subject>): Subject {
  return {
    id: overrides.id ?? "s-1",
    user_id: "u-1",
    name: overrides.name ?? "Matéria",
    color: overrides.color ?? "#E5533D",
    icon: overrides.icon ?? "book-open",
    weekly_goal_minutes: overrides.weekly_goal_minutes ?? 120,
    archived: overrides.archived ?? false,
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
});

describe("subjectFormSchema", () => {
  it("accepts valid subject payload", () => {
    expect(
      subjectFormSchema.safeParse({
        name: "Cálculo I",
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
        color: "red",
        icon: "book-open",
        weeklyGoalHours: 200,
      }).success,
    ).toBe(false);
  });
});
