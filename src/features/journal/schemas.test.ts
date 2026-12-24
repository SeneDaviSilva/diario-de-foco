import { describe, expect, it } from "vitest";
import { journalSessionSchema } from "./schemas";

describe("journalSessionSchema", () => {
  it("accepts a valid manual session payload", () => {
    expect(
      journalSessionSchema.safeParse({
        subjectId: "java-1",
        taskId: "",
        date: "2026-12-24",
        startTime: "14:00",
        durationMinutes: 45,
        notes: "Revisei coleções",
        difficulties: "Dúvida em HashMap",
        focusRating: 4,
      }).success,
    ).toBe(true);
  });

  it("rejects durations below 1 minute, invalid date/time, and out-of-range rating", () => {
    expect(
      journalSessionSchema.safeParse({
        subjectId: "java-1",
        taskId: "",
        date: "24/12/2026",
        startTime: "2:00",
        durationMinutes: 0,
        notes: "",
        difficulties: "",
        focusRating: 6,
      }).success,
    ).toBe(false);
  });
});
