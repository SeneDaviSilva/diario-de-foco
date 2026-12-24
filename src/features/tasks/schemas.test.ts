import { describe, expect, it } from "vitest";
import { taskFormSchema } from "./schemas";

describe("taskFormSchema", () => {
  it("accepts a valid task payload", () => {
    expect(
      taskFormSchema.safeParse({
        subjectId: "sub-123",
        title: "Estudar integração por partes",
        description: "Capítulo 7",
        priority: "high",
        status: "in_progress",
        dueDate: "2026-12-30",
        estimatedPomodoros: 3,
      }).success,
    ).toBe(true);
  });

  it("accepts empty due date and zero pomodoros", () => {
    expect(
      taskFormSchema.safeParse({
        subjectId: "sub-123",
        title: "Leitura complementar",
        description: "",
        priority: "low",
        status: "pending",
        dueDate: "",
        estimatedPomodoros: 0,
      }).success,
    ).toBe(true);
  });

  it("rejects missing subject, empty title, or invalid due date", () => {
    expect(
      taskFormSchema.safeParse({
        subjectId: "",
        title: "   ",
        description: "",
        priority: "medium",
        status: "pending",
        dueDate: "30/12/2026",
        estimatedPomodoros: -1,
      }).success,
    ).toBe(false);
  });
});
